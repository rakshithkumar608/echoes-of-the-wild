"""
Build script for HERO CHARACTER CREATION V01: Explorer (character_explorer_v01).
Targets Blender 5.3.1 headless execution:
  D:\blender.exe --background --python assets/characters/explorer/scripts/build_explorer_character_v01.py

Outputs:
  - assets/characters/explorer/models/explorer_character_v01.blend
  - public/assets/models/character_explorer_v01.glb
  - assets/characters/explorer/references/explorer_front_preview.png
  - assets/characters/explorer/references/explorer_back_preview.png
  - assets/characters/explorer/references/explorer_side_preview.png
  - assets/characters/explorer/references/explorer_idle_preview.png
"""

from __future__ import annotations

import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector


SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parents[3]

BLEND_OUT = REPO_ROOT / "assets" / "characters" / "explorer" / "models" / "explorer_character_v01.blend"
GLB_OUT = REPO_ROOT / "public" / "assets" / "models" / "character_explorer_v01.glb"
REF_DIR = REPO_ROOT / "assets" / "characters" / "explorer" / "references"

PREVIEW_FRONT = REF_DIR / "explorer_front_preview.png"
PREVIEW_BACK = REF_DIR / "explorer_back_preview.png"
PREVIEW_SIDE = REF_DIR / "explorer_side_preview.png"
PREVIEW_IDLE = REF_DIR / "explorer_idle_preview.png"


def ensure_dirs() -> None:
    BLEND_OUT.parent.mkdir(parents=True, exist_ok=True)
    GLB_OUT.parent.mkdir(parents=True, exist_ok=True)
    REF_DIR.mkdir(parents=True, exist_ok=True)


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_or_create_collection(name: str, parent: bpy.types.Collection | None = None) -> bpy.types.Collection:
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        target_parent = parent if parent is not None else bpy.context.scene.collection
        target_parent.children.link(col)
    return col


def link_to_collection(obj: bpy.types.Object, col: bpy.types.Collection) -> None:
    for existing in list(obj.users_collection):
        existing.objects.unlink(obj)
    col.objects.link(obj)


# ---------------------------------------------------------------------------
# Procedural 512x512 PBR Texture Generation (numpy -> packed bpy.data.images)
# ---------------------------------------------------------------------------

def _tileable_fbm(size: int, octaves: list[tuple[int, int, float]], seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    acc = np.zeros((size, size), dtype=np.float32)
    weight_sum = 0.0
    y_lin = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)
    x_lin = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)

    for fx, fy, amp in octaves:
        grid = rng.random((fy, fx), dtype=np.float32)
        gy = y_lin * fy
        gx = x_lin * fx
        y0 = np.floor(gy).astype(np.int32) % fy
        y1 = (y0 + 1) % fy
        ty = gy - np.floor(gy)
        ty = ty * ty * (3.0 - 2.0 * ty)

        x0 = np.floor(gx).astype(np.int32) % fx
        x1 = (x0 + 1) % fx
        tx = gx - np.floor(gx)
        tx = tx * tx * (3.0 - 2.0 * tx)

        c00 = grid[np.ix_(y0, x0)]
        c10 = grid[np.ix_(y0, x1)]
        c01 = grid[np.ix_(y1, x0)]
        c11 = grid[np.ix_(y1, x1)]

        nx0 = c00 + (c10 - c00) * tx[None, :]
        nx1 = c01 + (c11 - c01) * tx[None, :]
        val = nx0 + (nx1 - nx0) * ty[:, None]
        acc += val * amp
        weight_sum += amp

    f = acc / max(weight_sum, 1e-6)
    return (f - float(f.min())) / max(float(f.max() - f.min()), 1e-6)


def _height_to_normal_rgba(height: np.ndarray, strength: float) -> np.ndarray:
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    nx, ny, nz = -dx, -dy, np.ones_like(height)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)

    rgba = np.empty((height.shape[0], height.shape[1], 4), dtype=np.float32)
    rgba[..., 0] = (nx * inv_len) * 0.5 + 0.5
    rgba[..., 1] = (ny * inv_len) * 0.5 + 0.5
    rgba[..., 2] = (nz * inv_len) * 0.5 + 0.5
    rgba[..., 3] = 1.0
    return rgba


def _pack_image(name: str, rgba: np.ndarray, colorspace: str) -> bpy.types.Image:
    h, w, _ = rgba.shape
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = colorspace
    img.pixels.foreach_set(np.clip(rgba, 0.0, 1.0).ravel())
    img.pack()
    return img


def _make_pbr_mat(
    name: str,
    base_rgb_a: tuple[float, float, float],
    base_rgb_b: tuple[float, float, float],
    rough_range: tuple[float, float],
    metallic: float,
    normal_strength: float,
    octaves: list[tuple[int, int, float]],
    seed: int,
    weave_freq: int = 0,
    specular: float = 0.35,
    size: int = 512,
) -> bpy.types.Material:
    noise = _tileable_fbm(size, octaves, seed)
    if weave_freq > 0:
        u = np.linspace(0.0, math.tau * weave_freq, size, endpoint=False, dtype=np.float32)
        v = np.linspace(0.0, math.tau * weave_freq, size, endpoint=False, dtype=np.float32)
        weave = 0.5 + 0.25 * np.sin(u[None, :]) + 0.25 * np.sin(v[:, None])
        height = np.clip(noise * 0.72 + weave * 0.28, 0.0, 1.0)
    else:
        height = noise

    ca = np.array(base_rgb_a, dtype=np.float32)
    cb = np.array(base_rgb_b, dtype=np.float32)
    t = height[..., None]
    albedo = np.empty((size, size, 4), dtype=np.float32)
    albedo[..., :3] = ca + (cb - ca) * t
    albedo[..., 3] = 1.0

    r_lo, r_hi = rough_range
    r_val = np.clip(r_hi - height * (r_hi - r_lo), r_lo, r_hi)
    mr = np.empty((size, size, 4), dtype=np.float32)
    mr[..., 0] = 0.0
    mr[..., 1] = r_val
    mr[..., 2] = metallic
    mr[..., 3] = 1.0

    norm = _height_to_normal_rgba(height, normal_strength)

    img_base = _pack_image(f"T_{name}_BaseColor", albedo, "sRGB")
    img_norm = _pack_image(f"T_{name}_Normal", norm, "Non-Color")

    mat = bpy.data.materials.new(name=f"M_{name}")
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (520, 0)
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (200, 0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Specular IOR Level"].default_value = specular
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    n_base = nodes.new("ShaderNodeTexImage")
    n_base.image = img_base
    n_base.location = (-260, 220)
    links.new(n_base.outputs["Color"], bsdf.inputs["Base Color"])

    img_rough = _pack_image(f"T_{name}_Roughness", mr, "Non-Color")
    n_rough = nodes.new("ShaderNodeTexImage")
    n_rough.image = img_rough
    n_rough.location = (-260, -40)
    sep = nodes.new("ShaderNodeSeparateColor")
    sep.location = (-10, -40)
    links.new(n_rough.outputs["Color"], sep.inputs["Color"])
    links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])

    n_norm = nodes.new("ShaderNodeTexImage")
    n_norm.image = img_norm
    n_norm.location = (-260, -300)
    nmap = nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 0.7
    nmap.location = (-10, -300)
    links.new(n_norm.outputs["Color"], nmap.inputs["Color"])
    links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def create_character_materials() -> dict[str, bpy.types.Material]:
    mats: dict[str, bpy.types.Material] = {}

    mats["skin"] = _make_pbr_mat(
        "Explorer_Skin",
        (0.56, 0.37, 0.28),
        (0.68, 0.48, 0.37),
        (0.52, 0.66),
        0.0,
        0.65,
        [(16, 16, 0.5), (32, 32, 0.3), (64, 64, 0.2)],
        seed=11,
        specular=0.28,
    )
    mats["hair"] = _make_pbr_mat(
        "Explorer_Hair",
        (0.065, 0.042, 0.030),
        (0.14, 0.095, 0.068),
        (0.48, 0.68),
        0.0,
        2.2,
        [(8, 48, 0.5), (16, 96, 0.32), (32, 160, 0.18)],
        seed=22,
        specular=0.38,
    )
    mats["jacket"] = _make_pbr_mat(
        "Explorer_Jacket_Olive",
        (0.145, 0.195, 0.105),
        (0.235, 0.295, 0.170),
        (0.76, 0.92),
        0.0,
        1.8,
        [(12, 12, 0.4), (32, 32, 0.35), (64, 64, 0.25)],
        seed=33,
        weave_freq=72,
        specular=0.22,
    )
    mats["shirt"] = _make_pbr_mat(
        "Explorer_InnerShirt",
        (0.075, 0.088, 0.082),
        (0.125, 0.142, 0.135),
        (0.80, 0.94),
        0.0,
        1.2,
        [(16, 16, 0.5), (48, 48, 0.5)],
        seed=44,
        weave_freq=64,
        specular=0.18,
    )
    mats["trousers"] = _make_pbr_mat(
        "Explorer_Trousers",
        (0.105, 0.098, 0.088),
        (0.165, 0.155, 0.140),
        (0.78, 0.93),
        0.0,
        1.7,
        [(12, 12, 0.45), (32, 32, 0.35), (64, 64, 0.20)],
        seed=55,
        weave_freq=80,
        specular=0.20,
    )
    mats["leather"] = _make_pbr_mat(
        "Explorer_Backpack_Leather",
        (0.18, 0.105, 0.058),
        (0.32, 0.195, 0.115),
        (0.46, 0.72),
        0.0,
        2.1,
        [(8, 8, 0.45), (24, 24, 0.35), (64, 64, 0.20)],
        seed=66,
        specular=0.40,
    )
    mats["boots"] = _make_pbr_mat(
        "Explorer_Boots",
        (0.085, 0.055, 0.038),
        (0.175, 0.115, 0.080),
        (0.54, 0.80),
        0.0,
        2.4,
        [(10, 10, 0.45), (28, 28, 0.35), (72, 72, 0.20)],
        seed=77,
        specular=0.36,
    )
    mats["metal"] = _make_pbr_mat(
        "Explorer_Hardware_Metal",
        (0.24, 0.21, 0.16),
        (0.42, 0.37, 0.28),
        (0.28, 0.48),
        0.88,
        0.9,
        [(16, 16, 0.5), (48, 48, 0.5)],
        seed=88,
        specular=0.55,
    )

    # Emissive cyan Echo Core material
    echo_mat = bpy.data.materials.new("M_Explorer_EchoCore_Cyan")
    nt = echo_mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.16, 0.90, 0.98, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.15
        bsdf.inputs["Emission Color"].default_value = (0.14, 0.88, 1.0, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 2.6
    mats["echo"] = echo_mat

    # Eye sclera/iris dark stylized material
    eye_mat = bpy.data.materials.new("M_Explorer_Eyes")
    eb = eye_mat.node_tree.nodes.get("Principled BSDF")
    if eb:
        eb.inputs["Base Color"].default_value = (0.06, 0.045, 0.035, 1.0)
        eb.inputs["Roughness"].default_value = 0.12
    mats["eye"] = eye_mat

    return mats


# ---------------------------------------------------------------------------
# Lofted Organic Mesh Helpers
# ---------------------------------------------------------------------------

def _add_loft_ring_mesh(
    name: str,
    stations: list[tuple[Vector, float, float, float]],
    radial_segs: int,
    mat: bpy.types.Material,
    col: bpy.types.Collection,
    cap_bottom: bool = True,
    cap_top: bool = True,
    uv_scale: tuple[float, float] = (1.0, 1.0),
    subsurf_levels: int = 1,
    deform_fn=None,
) -> bpy.types.Object:
    """
    Lofts a smooth, organic closed surface through cross-section stations:
    each station is (center_pos, rx, ry, rot_z).
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings: list[list[bmesh.types.BMVert]] = []

    for s_idx, (center, rx, ry, rot_z) in enumerate(stations):
        cz, sz = math.cos(rot_z), math.sin(rot_z)
        row: list[bmesh.types.BMVert] = []
        for k in range(radial_segs):
            ang = (k / radial_segs) * math.tau
            lx = math.cos(ang) * rx
            ly = math.sin(ang) * ry
            wx = center.x + (lx * cz - ly * sz)
            wy = center.y + (lx * sz + ly * cz)
            wz = center.z
            if deform_fn is not None:
                wx, wy, wz = deform_fn(s_idx, k, ang, wx, wy, wz)
            row.append(bm.verts.new((wx, wy, wz)))
        rings.append(row)

    for s_idx in range(len(rings) - 1):
        v0 = (s_idx / max(1, len(rings) - 1)) * uv_scale[1]
        v1 = ((s_idx + 1) / max(1, len(rings) - 1)) * uv_scale[1]
        for k in range(radial_segs):
            k_next = (k + 1) % radial_segs
            u0 = (k / radial_segs) * uv_scale[0]
            u1 = ((k + 1) / radial_segs) * uv_scale[0]
            f = bm.faces.new(
                (rings[s_idx][k], rings[s_idx][k_next], rings[s_idx + 1][k_next], rings[s_idx + 1][k])
            )
            f.smooth = True
            for loop, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                loop[uv_layer].uv = uv

    if cap_bottom:
        fb = bm.faces.new(list(reversed(rings[0])))
        fb.smooth = True
        for loop in fb.loops:
            loop[uv_layer].uv = (0.5, 0.0)
        bmesh.ops.triangulate(bm, faces=[fb])
    if cap_top:
        ft = bm.faces.new(rings[-1])
        ft.smooth = True
        for loop in ft.loops:
            loop[uv_layer].uv = (0.5, uv_scale[1])
        bmesh.ops.triangulate(bm, faces=[ft])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    link_to_collection(obj, col)

    if subsurf_levels > 0:
        mod = obj.modifiers.new("Subsurf", "SUBSURF")
        mod.levels = subsurf_levels
        mod.render_levels = subsurf_levels

    return obj


def _add_beveled_box(
    bm: bmesh.types.BMesh,
    center_xform: Matrix,
    dims: tuple[float, float, float],
    bevel_offset: float = 0.005,
) -> None:
    res = bmesh.ops.create_cube(
        bm,
        size=1.0,
        matrix=center_xform @ Matrix.Diagonal((dims[0], dims[1], dims[2], 1.0)),
    )
    verts = res["verts"]
    edges = list({e for v in verts for e in v.link_edges})
    bmesh.ops.bevel(
        bm,
        geom=edges,
        offset=bevel_offset,
        offset_type="OFFSET",
        segments=2,
        profile=0.5,
        affect="EDGES",
    )


def _add_tube_along_points(
    bm: bmesh.types.BMesh,
    uv_layer: bmesh.types.BMLayerItem,
    points: list[Vector],
    radii: list[tuple[float, float]],
    radial_segs: int = 10,
    cap_start: bool = True,
    cap_end: bool = True,
    uv_scale: tuple[float, float] = (1.0, 2.0),
) -> None:
    rings: list[list[bmesh.types.BMVert]] = []
    up_ref = Vector((0.0, 0.0, 1.0))

    for i, pt in enumerate(points):
        if i == 0:
            tan = (points[1] - points[0]).normalized()
        elif i == len(points) - 1:
            tan = (points[-1] - points[-2]).normalized()
        else:
            tan = (points[i + 1] - points[i - 1]).normalized()

        side = tan.cross(up_ref)
        if side.length < 1e-4:
            side = Vector((1.0, 0.0, 0.0))
        else:
            side.normalize()
        up = side.cross(tan).normalized()

        rx, ry = radii[i]
        row: list[bmesh.types.BMVert] = []
        for k in range(radial_segs):
            ang = (k / radial_segs) * math.tau
            off = side * (math.cos(ang) * rx) + up * (math.sin(ang) * ry)
            row.append(bm.verts.new(pt + off))
        rings.append(row)

    for i in range(len(rings) - 1):
        v0 = (i / max(1, len(rings) - 1)) * uv_scale[1]
        v1 = ((i + 1) / max(1, len(rings) - 1)) * uv_scale[1]
        for k in range(radial_segs):
            k_next = (k + 1) % radial_segs
            u0 = (k / radial_segs) * uv_scale[0]
            u1 = ((k + 1) / radial_segs) * uv_scale[0]
            f = bm.faces.new((rings[i][k], rings[i][k_next], rings[i + 1][k_next], rings[i + 1][k]))
            f.smooth = True
            for loop, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                loop[uv_layer].uv = uv

    if cap_start:
        fs = bm.faces.new(list(reversed(rings[0])))
        fs.smooth = True
        bmesh.ops.triangulate(bm, faces=[fs])
    if cap_end:
        fe = bm.faces.new(rings[-1])
        fe.smooth = True
        bmesh.ops.triangulate(bm, faces=[fe])


# ---------------------------------------------------------------------------
# Anatomical Body, Face, Hair, Garments, Boots, Backpack & Echo Core Builders
# ---------------------------------------------------------------------------

def build_head_and_hair(mats: dict[str, bpy.types.Material], col: bpy.types.Collection) -> list[bpy.types.Object]:
    objs: list[bpy.types.Object] = []

    # Sculpted Neck + Jawline + Face + Cranium (Z = 1.44 to 1.80, facing -Y)
    head_stations = [
        (Vector((0.0, 0.015, 1.44)), 0.058, 0.058, 0.0),
        (Vector((0.0, 0.014, 1.495)), 0.052, 0.054, 0.0),
        (Vector((0.0, 0.014, 1.548)), 0.050, 0.052, 0.0),
        (Vector((0.0, -0.024, 1.588)), 0.056, 0.080, 0.0), # chin / lower jaw
        (Vector((0.0, -0.016, 1.628)), 0.072, 0.094, 0.0), # mouth / jaw angle
        (Vector((0.0, -0.009, 1.666)), 0.077, 0.098, 0.0), # cheekbones / nose tip
        (Vector((0.0, -0.004, 1.700)), 0.079, 0.101, 0.0), # eye line / nose bridge
        (Vector((0.0, -0.001, 1.724)), 0.080, 0.102, 0.0), # brow ridge
        (Vector((0.0, 0.005, 1.758)), 0.077, 0.098, 0.0),  # forehead
        (Vector((0.0, 0.012, 1.788)), 0.056, 0.074, 0.0),  # crown
        (Vector((0.0, 0.016, 1.802)), 0.022, 0.030, 0.0),  # apex
    ]

    def face_deform(s_idx: int, _k: int, ang: float, wx: float, wy: float, wz: float) -> tuple[float, float, float]:
        # ang is in [0, 2*pi): front (-Y) is at 1.5*pi
        d_front = ((ang - 1.5 * math.pi + math.pi) % math.tau) - math.pi
        front = max(0.0, -math.sin(ang))
        # Taper chin forward and slightly narrower
        if s_idx == 3:
            wy -= (front ** 2.0) * 0.024
            wx *= 0.78 + 0.22 * (1.0 - front)
        # Mouth / lips contour
        if s_idx == 4:
            lip = math.exp(-(d_front ** 2) / 0.07)
            wy -= lip * 0.014
        # Nose tip / nostrils at s_idx == 5
        if s_idx == 5:
            nose = math.exp(-(d_front ** 2) / 0.020)
            wy -= nose * 0.030
        # Eye sockets + nose bridge at s_idx == 6
        if s_idx == 6:
            nose_bridge = math.exp(-(d_front ** 2) / 0.018)
            eye_l = math.exp(-((d_front - 0.34) ** 2) / 0.038)
            eye_r = math.exp(-((d_front + 0.34) ** 2) / 0.038)
            wy -= nose_bridge * 0.016
            wy += (eye_l + eye_r) * 0.014
        # Pronounced brow ridge above eyes at s_idx == 7
        if s_idx == 7:
            brow = math.exp(-(d_front ** 2) / 0.26)
            wy -= brow * 0.012
        # Subtle sculpted ears on left/right sides
        if s_idx in (5, 6):
            side = abs(math.cos(ang)) ** 12
            wx += math.copysign(side * 0.014, wx)
        return wx, wy, wz

    head_obj = _add_loft_ring_mesh(
        "Explorer_Head",
        head_stations,
        radial_segs=32,
        mat=mats["skin"],
        col=col,
        subsurf_levels=1,
        deform_fn=face_deform,
    )
    objs.append(head_obj)

    # Eyes positioned cleanly in the sculpted sockets at Z = 1.698
    bm_eyes = bmesh.new()
    for sx in (-1.0, 1.0):
        m = Matrix.Translation((sx * 0.029, -0.089, 1.698))
        bmesh.ops.create_uvsphere(bm_eyes, u_segments=12, v_segments=10, radius=0.011, matrix=m)
    eye_mesh = bpy.data.meshes.new("Explorer_Eyes_Mesh")
    bm_eyes.to_mesh(eye_mesh)
    bm_eyes.free()
    eye_obj = bpy.data.objects.new("Explorer_Eyes", eye_mesh)
    eye_obj.data.materials.append(mats["eye"])
    link_to_collection(eye_obj, col)
    objs.append(eye_obj)

    # Full volumetric short messy hair cap + sculpted thick hair locks (no thin needle spikes)
    bm_hair = bmesh.new()
    h_uv = bm_hair.loops.layers.uv.new("UVMap")

    hair_cap_pts = [
        (Vector((0.0, 0.020, 1.605)), 0.061, 0.072, 0.0),  # tapered nape hugging skull
        (Vector((0.0, 0.016, 1.652)), 0.078, 0.094, 0.0),
        (Vector((0.0, 0.012, 1.702)), 0.085, 0.104, 0.0),
        (Vector((0.0, 0.008, 1.748)), 0.088, 0.108, 0.0),
        (Vector((0.0, 0.012, 1.785)), 0.076, 0.096, 0.0),
        (Vector((0.0, 0.016, 1.814)), 0.044, 0.058, 0.0),
    ]
    cap_rings: list[list[bmesh.types.BMVert]] = []
    segs = 20
    for s_idx, (c, rx, ry, _) in enumerate(hair_cap_pts):
        row = []
        for k in range(segs):
            ang = (k / segs) * math.tau
            front = max(0.0, -math.sin(ang))
            # Lift hairline smoothly above forehead & temples; taper nape cleanly
            z_lift = front * (0.125 if s_idx == 0 else 0.082 if s_idx == 1 else 0.036 if s_idx == 2 else 0.008)
            tuft = 1.0 + 0.045 * math.sin(ang * 6.0 + s_idx * 1.1)
            vx = c.x + math.cos(ang) * rx * tuft
            vy = c.y + math.sin(ang) * ry * tuft
            vz = c.z + z_lift
            row.append(bm_hair.verts.new((vx, vy, vz)))
        cap_rings.append(row)

    for s_idx in range(len(cap_rings) - 1):
        for k in range(segs):
            k_next = (k + 1) % segs
            f = bm_hair.faces.new(
                (cap_rings[s_idx][k], cap_rings[s_idx][k_next], cap_rings[s_idx + 1][k_next], cap_rings[s_idx + 1][k])
            )
            f.smooth = True
            for loop in f.loops:
                loop[h_uv].uv = (k / segs, s_idx / 5.0)
    ft = bm_hair.faces.new(cap_rings[-1])
    ft.smooth = True
    bmesh.ops.triangulate(bm_hair, faces=[ft])

    # Thick sculpted messy swept hair locks across fringe, crown, and temples
    locks = [
        ([Vector((0.02, -0.01, 1.805)), Vector((-0.025, -0.075, 1.775)), Vector((-0.062, -0.102, 1.732))], [(0.028, 0.016), (0.024, 0.014), (0.008, 0.007)]),
        ([Vector((-0.02, -0.01, 1.805)), Vector((0.028, -0.075, 1.772)), Vector((0.060, -0.098, 1.732))], [(0.028, 0.016), (0.022, 0.013), (0.008, 0.007)]),
        ([Vector((0.00, 0.00, 1.812)), Vector((0.004, -0.082, 1.772)), Vector((0.016, -0.108, 1.738))], [(0.030, 0.016), (0.024, 0.013), (0.009, 0.007)]),
        ([Vector((0.04, 0.02, 1.795)), Vector((0.084, -0.008, 1.745)), Vector((0.086, -0.035, 1.680))], [(0.026, 0.016), (0.022, 0.013), (0.008, 0.007)]),
        ([Vector((-0.04, 0.02, 1.795)), Vector((-0.084, -0.008, 1.745)), Vector((-0.086, -0.035, 1.680))], [(0.026, 0.016), (0.022, 0.013), (0.008, 0.007)]),
        ([Vector((0.00, 0.045, 1.79)), Vector((0.015, 0.102, 1.73)), Vector((0.012, 0.096, 1.645))], [(0.042, 0.020), (0.036, 0.018), (0.014, 0.010)]),
        ([Vector((-0.03, 0.045, 1.78)), Vector((-0.048, 0.096, 1.72)), Vector((-0.042, 0.088, 1.640))], [(0.036, 0.018), (0.030, 0.015), (0.012, 0.009)]),
        ([Vector((0.03, 0.045, 1.78)), Vector((0.048, 0.096, 1.72)), Vector((0.042, 0.088, 1.640))], [(0.036, 0.018), (0.030, 0.015), (0.012, 0.009)]),
    ]
    for pts, rads in locks:
        _add_tube_along_points(bm_hair, h_uv, pts, rads, radial_segs=7)

    # Subtle eyebrows tucked just above eye sockets
    for sx in (-1.0, 1.0):
        eb_pts = [
            Vector((sx * 0.015, -0.106, 1.716)),
            Vector((sx * 0.031, -0.102, 1.719)),
            Vector((sx * 0.046, -0.091, 1.714)),
        ]
        _add_tube_along_points(bm_hair, h_uv, eb_pts, [(0.004, 0.004), (0.0045, 0.004), (0.003, 0.003)], radial_segs=5)

    bmesh.ops.recalc_face_normals(bm_hair, faces=bm_hair.faces)
    hair_mesh = bpy.data.meshes.new("Explorer_Hair_Mesh")
    bm_hair.to_mesh(hair_mesh)
    bm_hair.free()
    hair_obj = bpy.data.objects.new("Explorer_Hair", hair_mesh)
    hair_obj.data.materials.append(mats["hair"])
    link_to_collection(hair_obj, col)
    sub = hair_obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    objs.append(hair_obj)

    return objs


def build_arms_and_hands(mats: dict[str, bpy.types.Material], col: bpy.types.Collection) -> list[bpy.types.Object]:
    """
    Builds bare forearms + detailed sculpted hands with 4 fingers and thumbs in A-pose.
    Sleeves/cuffs cover upper arms and upper forearms seamlessly.
    """
    objs: list[bpy.types.Object] = []

    for side, sx in (("L", 1.0), ("R", -1.0)):
        # Continuous bare forearm + palm mesh (no wrist pinch cap!)
        bm_arm = bmesh.new()
        uv_a = bm_arm.loops.layers.uv.new("UVMap")

        palm_dir = Vector((sx * 0.64, -0.18, -0.74)).normalized()
        out_dir = Vector((sx * 0.74, 0.16, 0.65)).normalized()
        fwd_dir = palm_dir.cross(out_dir).normalized() * sx

        wrist = Vector((sx * 0.575, -0.028, 1.025))
        palm_mid = wrist + palm_dir * 0.046
        knuckles = wrist + palm_dir * 0.090

        arm_palm_pts = [
            Vector((sx * 0.44, 0.02, 1.18)),
            Vector((sx * 0.51, -0.005, 1.10)),
            wrist,
            palm_mid,
            knuckles,
        ]
        _add_tube_along_points(
            bm_arm,
            uv_a,
            arm_palm_pts,
            [
                (0.045, 0.045),
                (0.041, 0.039),
                (0.028, 0.031),
                (0.019, 0.038),
                (0.015, 0.038),
            ],
            radial_segs=12,
        )

        # 4 fingers (Index, Middle, Ring, Pinky) fanning along fwd_dir
        finger_specs = [
            ("Index",  1.35, 0.072, 0.0092),
            ("Middle", 0.45, 0.080, 0.0094),
            ("Ring",  -0.45, 0.074, 0.0088),
            ("Pinky", -1.35, 0.058, 0.0076),
        ]
        for _fn, f_off, f_len, f_rad in finger_specs:
            base = knuckles + fwd_dir * (f_off * 0.020)
            p1 = base + palm_dir * (f_len * 0.42) - out_dir * 0.006
            p2 = p1 + palm_dir * (f_len * 0.34) - out_dir * 0.010
            p3 = p2 + palm_dir * (f_len * 0.24) - out_dir * 0.008
            _add_tube_along_points(
                bm_arm,
                uv_a,
                [base, p1, p2, p3],
                [(f_rad, f_rad), (f_rad * 0.9, f_rad * 0.9), (f_rad * 0.8, f_rad * 0.8), (f_rad * 0.55, f_rad * 0.55)],
                radial_segs=8,
            )

        # Opposable Thumb
        t_base = wrist + palm_dir * 0.026 + fwd_dir * 0.032 - out_dir * 0.008
        t_mid = t_base + palm_dir * 0.028 + fwd_dir * 0.018 - out_dir * 0.012
        t_tip = t_mid + palm_dir * 0.026 + fwd_dir * 0.006 - out_dir * 0.010
        _add_tube_along_points(
            bm_arm,
            uv_a,
            [t_base, t_mid, t_tip],
            [(0.011, 0.011), (0.0095, 0.0095), (0.007, 0.007)],
            radial_segs=8,
        )

        bmesh.ops.recalc_face_normals(bm_arm, faces=bm_arm.faces)
        arm_mesh = bpy.data.meshes.new(f"Explorer_ForearmHand_{side}_Mesh")
        bm_arm.to_mesh(arm_mesh)
        bm_arm.free()
        arm_obj = bpy.data.objects.new(f"Explorer_ForearmHand_{side}", arm_mesh)
        arm_obj.data.materials.append(mats["skin"])
        link_to_collection(arm_obj, col)
        sub = arm_obj.modifiers.new("Subsurf", "SUBSURF")
        sub.levels = 1
        sub.render_levels = 1
        objs.append(arm_obj)

    return objs


def build_jacket_and_shirt(mats: dict[str, bpy.types.Material], col: bpy.types.Collection) -> list[bpy.types.Object]:
    """
    Builds the dark inner shirt neck/collar layer and the detailed olive exploration
    jacket (torso, raised collar, front zipper placket, pockets, rolled sleeves & cuffs).
    """
    objs: list[bpy.types.Object] = []

    # 1. Dark Inner Shirt (visible at upper chest / open jacket collar)
    shirt_stations = [
        (Vector((0.0, 0.005, 1.24)), 0.148, 0.105, 0.0),
        (Vector((0.0, 0.005, 1.37)), 0.165, 0.112, 0.0),
        (Vector((0.0, 0.008, 1.46)), 0.112, 0.088, 0.0),
        (Vector((0.0, 0.012, 1.505)), 0.068, 0.068, 0.0),
    ]
    shirt_obj = _add_loft_ring_mesh(
        "Explorer_InnerShirt",
        shirt_stations,
        radial_segs=18,
        mat=mats["shirt"],
        col=col,
        subsurf_levels=1,
    )
    objs.append(shirt_obj)

    # 2. Olive Exploration Jacket Torso (natural human chest/rib/waist folds)
    jacket_stations = [
        (Vector((0.0, 0.004, 0.855)), 0.184, 0.132, 0.0),  # hem skirt cleanly outside pelvis
        (Vector((0.0, 0.003, 0.94)),  0.176, 0.128, 0.0),  # hip / belt line
        (Vector((0.0, 0.002, 1.05)),  0.162, 0.118, 0.0),  # waist taper
        (Vector((0.0, 0.000, 1.18)),  0.178, 0.128, 0.0),  # mid ribs
        (Vector((0.0, 0.000, 1.32)),  0.194, 0.136, 0.0),  # chest & lats
        (Vector((0.0, 0.005, 1.42)),  0.198, 0.126, 0.0),  # upper chest / shoulder shelf
        (Vector((0.0, 0.010, 1.47)),  0.110, 0.095, 0.0),  # neck opening
    ]

    def jacket_deform(s_idx: int, _k: int, ang: float, wx: float, wy: float, wz: float) -> tuple[float, float, float]:
        front = max(0.0, -math.sin(ang))
        back = max(0.0, math.sin(ang))
        # Subtle fabric fold waves around hem
        if s_idx in (0, 1):
            fold = math.sin(ang * 6.0 + s_idx * 1.1) * 0.0025
            wx += math.cos(ang) * fold
            wy += math.sin(ang) * fold
        # Chest pectoral volume & shoulder blade back contour
        if s_idx in (4, 5):
            wy -= (front ** 1.5) * 0.012
            wy += (back ** 1.5) * 0.010
        # Open V-notch at collar top front
        if s_idx == 6 and front > 0.7:
            wz -= (front - 0.7) * 0.08
        return wx, wy, wz

    jacket_obj = _add_loft_ring_mesh(
        "Explorer_Jacket_Torso",
        jacket_stations,
        radial_segs=24,
        mat=mats["jacket"],
        col=col,
        cap_top=False,
        uv_scale=(2.0, 2.0),
        subsurf_levels=1,
        deform_fn=jacket_deform,
    )
    solid = jacket_obj.modifiers.new("Solidify", "SOLIDIFY")
    solid.thickness = 0.012
    solid.offset = 1.0
    objs.append(jacket_obj)

    # 3. Jacket Collar, Zipper Placket, Chest & Waist Pockets, Sleeves & Cuffs
    bm_det = bmesh.new()
    d_uv = bm_det.loops.layers.uv.new("UVMap")

    # Sculpted upturned jacket collar (tapered cleanly into front throat)
    collar_pts = []
    collar_rads = []
    for i in range(11):
        t = i / 10.0
        ang = -math.pi * 0.38 + t * (math.tau - math.pi * 0.24)
        cx = math.cos(ang) * 0.084
        cy = 0.010 + math.sin(ang) * 0.086
        cz = 1.466 + (0.044 * math.sin(t * math.pi))
        collar_pts.append(Vector((cx, cy, cz)))
        taper = 0.45 + 0.55 * math.sin(t * math.pi)
        collar_rads.append((0.020 * taper, 0.032 * taper))
    _add_tube_along_points(bm_det, d_uv, collar_pts, collar_rads, radial_segs=8)

    # Front zipper placket strip integrated against chest/waist
    zip_mat = Matrix.Translation((0.0, -0.132, 1.145))
    _add_beveled_box(bm_det, zip_mat, (0.024, 0.014, 0.55), 0.004)

    # Chest pockets (left & right) + lower hip pockets
    pocket_boxes = [
        (0.095, -0.132, 1.29, 0.088, 0.018, 0.105, -0.22),
        (-0.095, -0.132, 1.29, 0.088, 0.018, 0.105, 0.22),
        (0.115, -0.124, 0.96, 0.105, 0.022, 0.118, -0.24),
        (-0.115, -0.124, 0.96, 0.105, 0.022, 0.118, 0.24),
    ]
    for px, py, pz, sx_b, sy_b, sz_b, rz in pocket_boxes:
        pm = Matrix.Translation((px, py, pz)) @ Euler((0.0, 0.0, rz), "XYZ").to_matrix().to_4x4()
        _add_beveled_box(bm_det, pm, (sx_b, sy_b, sz_b), 0.005)
        fm = Matrix.Translation((px, py - 0.005, pz + sz_b * 0.42)) @ Euler((0.0, 0.0, rz), "XYZ").to_matrix().to_4x4()
        _add_beveled_box(bm_det, fm, (sx_b * 1.06, sy_b * 1.25, 0.026), 0.004)

    # Jacket sleeves + rolled cuffs (tucked seamlessly into shoulder sockets)
    for sx in (1.0, -1.0):
        sleeve_pts = [
            Vector((sx * 0.125, 0.002, 1.40)),
            Vector((sx * 0.215, 0.010, 1.375)),
            Vector((sx * 0.340, 0.022, 1.29)),
            Vector((sx * 0.415, 0.028, 1.21)),
            Vector((sx * 0.455, 0.018, 1.16)),
        ]
        sleeve_rads = [
            (0.088, 0.084),
            (0.076, 0.072),
            (0.064, 0.060),
            (0.059, 0.056),
            (0.057, 0.055),
        ]
        _add_tube_along_points(bm_det, d_uv, sleeve_pts, sleeve_rads, radial_segs=14)

        # Rolled sleeve cuff ring
        cuff_pts = [
            Vector((sx * 0.448, 0.020, 1.168)),
            Vector((sx * 0.466, 0.014, 1.148)),
        ]
        _add_tube_along_points(
            bm_det,
            d_uv,
            cuff_pts,
            [(0.060, 0.058), (0.058, 0.056)],
            radial_segs=14,
        )

    bmesh.ops.recalc_face_normals(bm_det, faces=bm_det.faces)
    det_mesh = bpy.data.meshes.new("Explorer_Jacket_Details_Mesh")
    bm_det.to_mesh(det_mesh)
    bm_det.free()
    det_obj = bpy.data.objects.new("Explorer_Jacket_Details", det_mesh)
    det_obj.data.materials.append(mats["jacket"])
    link_to_collection(det_obj, col)
    sub_det = det_obj.modifiers.new("Subsurf", "SUBSURF")
    sub_det.levels = 1
    sub_det.render_levels = 1
    objs.append(det_obj)

    return objs


def build_trousers_and_boots(mats: dict[str, bpy.types.Material], col: bpy.types.Collection) -> list[bpy.types.Object]:
    objs: list[bpy.types.Object] = []

    # 1. Pelvis / Hip block of utility trousers (nested cleanly inside jacket hem)
    pelvis_stations = [
        (Vector((0.0, 0.005, 0.80)), 0.168, 0.116, 0.0),
        (Vector((0.0, 0.003, 0.89)), 0.164, 0.114, 0.0),
        (Vector((0.0, 0.003, 0.98)), 0.154, 0.108, 0.0),
    ]
    pelvis_obj = _add_loft_ring_mesh(
        "Explorer_Trousers_Pelvis",
        pelvis_stations,
        radial_segs=20,
        mat=mats["trousers"],
        col=col,
        uv_scale=(2.0, 1.0),
        subsurf_levels=1,
    )
    objs.append(pelvis_obj)

    # 2. Left & Right trouser legs + thigh utility cargo pouches (athletic proportions)
    bm_legs = bmesh.new()
    l_uv = bm_legs.loops.layers.uv.new("UVMap")
    for sx in (1.0, -1.0):
        leg_pts = [
            Vector((sx * 0.095, 0.002, 0.90)),
            Vector((sx * 0.104, -0.004, 0.72)),
            Vector((sx * 0.108, -0.010, 0.51)),  # knee
            Vector((sx * 0.110, 0.012, 0.34)),   # calf muscle
            Vector((sx * 0.110, 0.015, 0.22)),   # top of boot collar
            Vector((sx * 0.110, 0.015, 0.14)),   # tucked cleanly inside boot
        ]
        leg_rads = [
            (0.102, 0.108),
            (0.092, 0.096),
            (0.078, 0.082),
            (0.072, 0.076),
            (0.056, 0.058),
            (0.054, 0.056),
        ]
        _add_tube_along_points(bm_legs, l_uv, leg_pts, leg_rads, radial_segs=14, cap_end=False)

        # Slim thigh cargo pocket / utility pouch fitted closely to leg contour
        pm = Matrix.Translation((sx * 0.182, -0.004, 0.72)) @ Euler((0.0, sx * -0.04, sx * -0.08), "XYZ").to_matrix().to_4x4()
        _add_beveled_box(bm_legs, pm, (0.024, 0.086, 0.128), 0.005)
        fm = Matrix.Translation((sx * 0.184, -0.004, 0.772)) @ Euler((0.0, sx * -0.04, sx * -0.08), "XYZ").to_matrix().to_4x4()
        _add_beveled_box(bm_legs, fm, (0.028, 0.090, 0.026), 0.004)

    bmesh.ops.recalc_face_normals(bm_legs, faces=bm_legs.faces)
    legs_mesh = bpy.data.meshes.new("Explorer_Trousers_Legs_Mesh")
    bm_legs.to_mesh(legs_mesh)
    bm_legs.free()
    legs_obj = bpy.data.objects.new("Explorer_Trousers_Legs", legs_mesh)
    legs_obj.data.materials.append(mats["trousers"])
    link_to_collection(legs_obj, col)
    sub_l = legs_obj.modifiers.new("Subsurf", "SUBSURF")
    sub_l.levels = 1
    sub_l.render_levels = 1
    objs.append(legs_obj)

    # 3. Leather Belt + Brass Buckle (cinched neatly over jacket waist)
    bm_belt = bmesh.new()
    b_uv = bm_belt.loops.layers.uv.new("UVMap")
    belt_pts = []
    belt_rads = []
    for i in range(17):
        ang = (i / 16.0) * math.tau
        belt_pts.append(Vector((math.cos(ang) * 0.184, 0.003 + math.sin(ang) * 0.134, 0.945)))
        belt_rads.append((0.012, 0.020))
    _add_tube_along_points(bm_belt, b_uv, belt_pts, belt_rads, radial_segs=6, cap_start=False, cap_end=False)
    bmesh.ops.recalc_face_normals(bm_belt, faces=bm_belt.faces)
    belt_mesh = bpy.data.meshes.new("Explorer_Belt_Mesh")
    bm_belt.to_mesh(belt_mesh)
    bm_belt.free()
    belt_obj = bpy.data.objects.new("Explorer_Belt", belt_mesh)
    belt_obj.data.materials.append(mats["leather"])
    link_to_collection(belt_obj, col)
    objs.append(belt_obj)

    # 4. Detailed Lace-Up Hiking Boots (continuous ankle-to-toe mesh, no ankle pinch!)
    bm_boots = bmesh.new()
    bt_uv = bm_boots.loops.layers.uv.new("UVMap")

    for sx in (1.0, -1.0):
        bx = sx * 0.110
        # Continuous boot upper sweeping from ankle collar (Z=0.23) down heel & forward to toe box
        boot_pts = [
            Vector((bx, 0.016, 0.230)),
            Vector((bx, 0.018, 0.150)),
            Vector((bx, 0.014, 0.085)),
            Vector((bx, -0.025, 0.062)),
            Vector((bx, -0.105, 0.054)),
            Vector((bx, -0.180, 0.040)),
        ]
        _add_tube_along_points(
            bm_boots,
            bt_uv,
            boot_pts,
            [
                (0.065, 0.066),
                (0.061, 0.064),
                (0.060, 0.072),
                (0.058, 0.052),
                (0.055, 0.040),
                (0.042, 0.024),
            ],
            radial_segs=14,
        )

        # Heel block extending cleanly down into sole
        heel_pts = [
            Vector((bx, 0.020, 0.085)),
            Vector((bx, 0.018, 0.024)),
        ]
        _add_tube_along_points(
            bm_boots,
            bt_uv,
            heel_pts,
            [(0.056, 0.062), (0.056, 0.062)],
            radial_segs=12,
        )

        # Thick lugged boot sole overlapping seamlessly into boot upper and resting at Z=0.000
        sole_pts = [
            Vector((bx, 0.030, 0.019)),
            Vector((bx, -0.045, 0.019)),
            Vector((bx, -0.125, 0.019)),
            Vector((bx, -0.182, 0.020)),
        ]
        _add_tube_along_points(
            bm_boots,
            bt_uv,
            sole_pts,
            [(0.056, 0.019), (0.059, 0.019), (0.056, 0.019), (0.042, 0.015)],
            radial_segs=12,
        )

        # Lace ridges across boot tongue
        for l_idx in range(4):
            lz = 0.100 + l_idx * 0.028
            ly = -0.052 + l_idx * 0.012
            lm = Matrix.Translation((bx, ly, lz)) @ Euler((0.48, 0.0, 0.0), "XYZ").to_matrix().to_4x4()
            bmesh.ops.create_cube(bm_boots, size=1.0, matrix=lm @ Matrix.Diagonal((0.052, 0.012, 0.010, 1.0)))

    bmesh.ops.recalc_face_normals(bm_boots, faces=bm_boots.faces)
    boots_mesh = bpy.data.meshes.new("Explorer_Boots_Mesh")
    bm_boots.to_mesh(boots_mesh)
    bm_boots.free()
    boots_obj = bpy.data.objects.new("Explorer_Boots", boots_mesh)
    boots_obj.data.materials.append(mats["boots"])
    link_to_collection(boots_obj, col)
    sub_bt = boots_obj.modifiers.new("Subsurf", "SUBSURF")
    sub_bt.levels = 1
    sub_bt.render_levels = 1
    objs.append(boots_obj)

    return objs


def build_backpack_and_echo_devices(mats: dict[str, bpy.types.Material], col: bpy.types.Collection) -> list[bpy.types.Object]:
    """
    Builds the brown leather exploration backpack, contoured shoulder straps,
    brass buckles, backpack glowing cyan Echo Core, and right wrist Echo device.
    """
    objs: list[bpy.types.Object] = []

    # 1. Backpack Main Body + Flap + Pockets + Straps
    bm_pack = bmesh.new()
    p_uv = bm_pack.loops.layers.uv.new("UVMap")

    # Main pack body contoured smoothly behind the jacket back (Y = 0.14 .. 0.34, Z = 0.99 .. 1.43)
    pack_stations = [
        (Vector((0.0, 0.225, 0.985)), 0.155, 0.095, 0.0),
        (Vector((0.0, 0.235, 1.06)),  0.172, 0.108, 0.0),
        (Vector((0.0, 0.240, 1.22)),  0.175, 0.110, 0.0),
        (Vector((0.0, 0.235, 1.38)),  0.165, 0.102, 0.0),
        (Vector((0.0, 0.220, 1.44)),  0.135, 0.082, 0.0),
    ]
    pack_obj = _add_loft_ring_mesh(
        "Explorer_Backpack_Body",
        pack_stations,
        radial_segs=16,
        mat=mats["leather"],
        col=col,
        uv_scale=(2.0, 2.0),
        subsurf_levels=1,
    )
    objs.append(pack_obj)

    # Top storm flap, lower front pocket, side pouches, and contoured shoulder straps
    bm_pack_det = bmesh.new()
    pd_uv = bm_pack_det.loops.layers.uv.new("UVMap")

    # Top flap hood
    flap_m = Matrix.Translation((0.0, 0.250, 1.402)) @ Euler((0.24, 0.0, 0.0), "XYZ").to_matrix().to_4x4()
    _add_beveled_box(bm_pack_det, flap_m, (0.295, 0.165, 0.075), 0.012)

    # Lower rear pocket on backpack
    low_m = Matrix.Translation((0.0, 0.340, 1.075))
    _add_beveled_box(bm_pack_det, low_m, (0.215, 0.055, 0.125), 0.012)

    # Side pockets
    for sx in (-1.0, 1.0):
        sp_m = Matrix.Translation((sx * 0.180, 0.24, 1.16))
        _add_beveled_box(bm_pack_det, sp_m, (0.048, 0.11, 0.175), 0.008)

    # Shoulder straps hugging the jacket shoulders cleanly from pack top -> chest -> underarm -> pack bottom
    for sx in (1.0, -1.0):
        strap_pts = [
            Vector((sx * 0.095, 0.145, 1.41)),
            Vector((sx * 0.112, 0.070, 1.460)),
            Vector((sx * 0.115, -0.020, 1.445)),
            Vector((sx * 0.118, -0.104, 1.358)),
            Vector((sx * 0.132, -0.124, 1.235)),
            Vector((sx * 0.174, -0.056, 1.095)),
            Vector((sx * 0.176, 0.072, 1.015)),
            Vector((sx * 0.138, 0.155, 1.005)),
        ]
        strap_rads = [(0.025, 0.009)] * len(strap_pts)
        _add_tube_along_points(bm_pack_det, pd_uv, strap_pts, strap_rads, radial_segs=8)

    # Vertical leather straps on backpack back
    for sx in (-1.0, 1.0):
        vs_m = Matrix.Translation((sx * 0.095, 0.342, 1.29))
        bmesh.ops.create_cube(bm_pack_det, size=1.0, matrix=vs_m @ Matrix.Diagonal((0.032, 0.020, 0.24, 1.0)))

    bmesh.ops.recalc_face_normals(bm_pack_det, faces=bm_pack_det.faces)
    pdet_mesh = bpy.data.meshes.new("Explorer_Backpack_Details_Mesh")
    bm_pack_det.to_mesh(pdet_mesh)
    bm_pack_det.free()
    pdet_obj = bpy.data.objects.new("Explorer_Backpack_Details", pdet_mesh)
    pdet_obj.data.materials.append(mats["leather"])
    link_to_collection(pdet_obj, col)
    sub_pd = pdet_obj.modifiers.new("Subsurf", "SUBSURF")
    sub_pd.levels = 1
    sub_pd.render_levels = 1
    objs.append(pdet_obj)

    # 2. Brass Buckles & Hardware (Backpack + Belt Buckle)
    bm_hw = bmesh.new()
    for sx in (-1.0, 1.0):
        b1 = Matrix.Translation((sx * 0.095, 0.352, 1.24))
        bmesh.ops.create_cube(bm_hw, size=1.0, matrix=b1 @ Matrix.Diagonal((0.042, 0.018, 0.032, 1.0)))
        b2 = Matrix.Translation((sx * 0.128, -0.124, 1.24))
        bmesh.ops.create_cube(bm_hw, size=1.0, matrix=b2 @ Matrix.Diagonal((0.038, 0.016, 0.028, 1.0)))
    # Belt buckle
    bb = Matrix.Translation((0.0, -0.142, 0.945))
    bmesh.ops.create_cube(bm_hw, size=1.0, matrix=bb @ Matrix.Diagonal((0.052, 0.022, 0.040, 1.0)))
    bmesh.ops.recalc_face_normals(bm_hw, faces=bm_hw.faces)
    hw_mesh = bpy.data.meshes.new("Explorer_Hardware_Mesh")
    bm_hw.to_mesh(hw_mesh)
    bm_hw.free()
    hw_obj = bpy.data.objects.new("Explorer_Hardware", hw_mesh)
    hw_obj.data.materials.append(mats["metal"])
    link_to_collection(hw_obj, col)
    objs.append(hw_obj)

    # 3. Backpack Echo Core Housing (metallic bezel) + Cyan Glowing Core
    bm_bezel = bmesh.new()
    bez_m = Matrix.Translation((0.0, 0.352, 1.255)) @ Euler((math.pi * 0.5, 0.0, 0.0), "XYZ").to_matrix().to_4x4()
    bmesh.ops.create_cone(bm_bezel, cap_ends=True, cap_tris=True, segments=20, radius1=0.068, radius2=0.062, depth=0.028, matrix=bez_m)

    # Wrist cuff housing on right forearm (sx = -1.0, near Z = 1.045)
    wrist_pos = Vector((-0.555, -0.020, 1.048))
    arm_axis = Vector((-0.135, -0.046, -0.155)).normalized()
    wrist_rot = arm_axis.to_track_quat("Z", "Y").to_matrix().to_4x4()
    wc_m = Matrix.Translation(wrist_pos) @ wrist_rot
    bmesh.ops.create_cone(bm_bezel, cap_ends=True, cap_tris=True, segments=16, radius1=0.040, radius2=0.036, depth=0.058, matrix=wc_m)
    # Wrist dial bezel on outer face
    dial_m = Matrix.Translation(wrist_pos + Vector((-0.026, -0.015, 0.012))) @ Euler((0.0, -math.pi * 0.38, 0.25), "XYZ").to_matrix().to_4x4()
    bmesh.ops.create_cone(bm_bezel, cap_ends=True, cap_tris=True, segments=16, radius1=0.024, radius2=0.022, depth=0.014, matrix=dial_m)

    bmesh.ops.recalc_face_normals(bm_bezel, faces=bm_bezel.faces)
    bez_mesh = bpy.data.meshes.new("Explorer_EchoHousing_Mesh")
    bm_bezel.to_mesh(bez_mesh)
    bm_bezel.free()
    bez_obj = bpy.data.objects.new("Explorer_EchoHousing", bez_mesh)
    bez_obj.data.materials.append(mats["metal"])
    link_to_collection(bez_obj, col)
    objs.append(bez_obj)

    # Separate Glowing Cyan Echo Core Crystal/Dial Object
    bm_echo = bmesh.new()
    ec_m = Matrix.Translation((0.0, 0.365, 1.255)) @ Euler((math.pi * 0.5, 0.0, 0.0), "XYZ").to_matrix().to_4x4()
    bmesh.ops.create_cone(bm_echo, cap_ends=True, cap_tris=True, segments=18, radius1=0.044, radius2=0.038, depth=0.018, matrix=ec_m)
    wd_m = Matrix.Translation(wrist_pos + Vector((-0.032, -0.018, 0.015))) @ Euler((0.0, -math.pi * 0.38, 0.25), "XYZ").to_matrix().to_4x4()
    bmesh.ops.create_cone(bm_echo, cap_ends=True, cap_tris=True, segments=16, radius1=0.017, radius2=0.015, depth=0.010, matrix=wd_m)

    bmesh.ops.recalc_face_normals(bm_echo, faces=bm_echo.faces)
    echo_mesh = bpy.data.meshes.new("Explorer_EchoCore_Mesh")
    bm_echo.to_mesh(echo_mesh)
    bm_echo.free()
    echo_obj = bpy.data.objects.new("Explorer_EchoCore", echo_mesh)
    echo_obj.data.materials.append(mats["echo"])
    link_to_collection(echo_obj, col)
    objs.append(echo_obj)

    return objs


# ---------------------------------------------------------------------------
# Humanoid Armature, Deterministic Smooth Skin Weighting & Idle Animations
# ---------------------------------------------------------------------------

def create_humanoid_armature(col: bpy.types.Collection) -> bpy.types.Object:
    arm_data = bpy.data.armatures.new("Explorer_Armature_Data")
    arm_data.display_type = "OCTAHEDRAL"
    arm_obj = bpy.data.objects.new("Explorer_Armature", arm_data)
    link_to_collection(arm_obj, col)

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(
        name: str,
        head: tuple[float, float, float],
        tail: tuple[float, float, float],
        parent: bpy.types.EditBone | None = None,
        connected: bool = False,
    ) -> bpy.types.EditBone:
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent is not None:
            b.parent = parent
            b.use_connect = connected
        return b

    root = add_bone("Root", (0.0, 0.0, 0.0), (0.0, -0.25, 0.0))
    pelvis = add_bone("Pelvis", (0.0, 0.0, 0.92), (0.0, 0.0, 1.05), root)
    spine = add_bone("Spine", (0.0, 0.0, 1.05), (0.0, 0.0, 1.24), pelvis, True)
    chest = add_bone("Chest", (0.0, 0.0, 1.24), (0.0, 0.005, 1.46), spine, True)
    neck = add_bone("Neck", (0.0, 0.005, 1.46), (0.0, 0.005, 1.56), chest, True)
    add_bone("Head", (0.0, 0.005, 1.56), (0.0, 0.005, 1.78), neck, True)

    for side, sx in (("L", 1.0), ("R", -1.0)):
        clav = add_bone(
            f"Clavicle.{side}",
            (sx * 0.035, 0.0, 1.41),
            (sx * 0.175, 0.006, 1.415),
            chest,
        )
        uarm = add_bone(
            f"UpperArm.{side}",
            (sx * 0.175, 0.006, 1.415),
            (sx * 0.415, 0.028, 1.21),
            clav,
            True,
        )
        farm = add_bone(
            f"Forearm.{side}",
            (sx * 0.415, 0.028, 1.21),
            (sx * 0.575, -0.028, 1.025),
            uarm,
            True,
        )
        hand = add_bone(
            f"Hand.{side}",
            (sx * 0.575, -0.028, 1.025),
            (sx * 0.635, -0.045, 0.955),
            farm,
            True,
        )
        # Finger bones
        palm_dir = Vector((sx * 0.64, -0.18, -0.74)).normalized()
        out_dir = Vector((sx * 0.74, 0.16, 0.65)).normalized()
        fwd_dir = palm_dir.cross(out_dir).normalized() * sx
        knuckles = Vector((sx * 0.575, -0.028, 1.025)) + palm_dir * 0.092

        for fname, foff, flen in (
            ("Index", 1.35, 0.068),
            ("Middle", 0.45, 0.075),
            ("Ring", -0.45, 0.070),
            ("Pinky", -1.35, 0.055),
        ):
            fb_h = knuckles + fwd_dir * (foff * 0.020)
            fb_t = fb_h + palm_dir * flen
            add_bone(f"{fname}.{side}", tuple(fb_h), tuple(fb_t), hand)

        th_h = Vector((sx * 0.575, -0.028, 1.025)) + palm_dir * 0.028 + fwd_dir * 0.032
        th_t = th_h + palm_dir * 0.052 + fwd_dir * 0.022
        add_bone(f"Thumb.{side}", tuple(th_h), tuple(th_t), hand)

        # Leg chain
        thigh = add_bone(
            f"Thigh.{side}",
            (sx * 0.105, 0.0, 0.92),
            (sx * 0.108, -0.012, 0.51),
            pelvis,
        )
        calf = add_bone(
            f"Calf.{side}",
            (sx * 0.108, -0.012, 0.51),
            (sx * 0.110, 0.018, 0.085),
            thigh,
            True,
        )
        foot = add_bone(
            f"Foot.{side}",
            (sx * 0.110, 0.018, 0.085),
            (sx * 0.110, -0.105, 0.025),
            calf,
            True,
        )
        add_bone(
            f"Toe.{side}",
            (sx * 0.110, -0.105, 0.025),
            (sx * 0.110, -0.185, 0.020),
            foot,
            True,
        )

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def _point_segment_dist(p: Vector, a: Vector, b: Vector) -> float:
    ab = b - a
    len_sq = ab.length_squared
    if len_sq < 1e-8:
        return (p - a).length
    t = max(0.0, min(1.0, (p - a).dot(ab) / len_sq))
    proj = a + ab * t
    return (p - proj).length


def apply_modifiers_and_skin_weights(arm_obj: bpy.types.Object, mesh_objs: list[bpy.types.Object]) -> None:
    """
    Applies subdivision/solidify modifiers for clean game-ready geometry,
    parents meshes to the humanoid armature, and assigns smooth side-isolated
    anatomical skin weights (plus rigid bindings for backpack & Echo Core hardware).
    """
    # Cache bone rest segments in armature local space
    bone_segments: dict[str, tuple[Vector, Vector]] = {}
    for b in arm_obj.data.bones:
        bone_segments[b.name] = (b.head_local.copy(), b.tail_local.copy())

    rigid_objects = {
        "Explorer_Head": [("Head", 0.92), ("Neck", 0.08)],
        "Explorer_Eyes": [("Head", 1.0)],
        "Explorer_Hair": [("Head", 1.0)],
        "Explorer_Backpack_Body": [("Chest", 0.85), ("Spine", 0.15)],
        "Explorer_Backpack_Details": [("Chest", 0.88), ("Spine", 0.12)],
        "Explorer_Hardware": [("Chest", 0.65), ("Pelvis", 0.35)],
        "Explorer_EchoHousing": [("Chest", 1.0)],
        "Explorer_EchoCore": [("Chest", 1.0)],
    }

    for obj in mesh_objs:
        bpy.context.view_layer.objects.active = obj
        for mod in list(obj.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)

        # Parent cleanly to armature
        obj.parent = arm_obj
        arm_mod = obj.modifiers.new("Armature", "ARMATURE")
        arm_mod.object = arm_obj

        # Ensure vertex groups exist for all deform bones
        vgroups: dict[str, bpy.types.VertexGroup] = {}
        for bname in bone_segments:
            if bname == "Root":
                continue
            vgroups[bname] = obj.vertex_groups.new(name=bname)

        mesh = obj.data

        # Special handling for rigid or split objects
        if obj.name in ("Explorer_EchoHousing", "Explorer_EchoCore"):
            for v in mesh.vertices:
                if v.co.x < -0.25:
                    vgroups["Forearm.R"].add([v.index], 1.0, "REPLACE")
                else:
                    vgroups["Chest"].add([v.index], 1.0, "REPLACE")
            continue

        if obj.name == "Explorer_Hardware":
            for v in mesh.vertices:
                if v.co.z < 1.02:
                    vgroups["Pelvis"].add([v.index], 1.0, "REPLACE")
                else:
                    vgroups["Chest"].add([v.index], 1.0, "REPLACE")
            continue

        if obj.name == "Explorer_Head":
            for v in mesh.vertices:
                t_head = max(0.0, min(1.0, (v.co.z - 1.46) / 0.11))
                vgroups["Head"].add([v.index], t_head, "REPLACE")
                vgroups["Neck"].add([v.index], (1.0 - t_head) * 0.75, "REPLACE")
                vgroups["Chest"].add([v.index], (1.0 - t_head) * 0.25, "REPLACE")
            continue

        if obj.name in rigid_objects:
            for bname, w in rigid_objects[obj.name]:
                vgroups[bname].add([v.index for v in mesh.vertices], w, "REPLACE")
            continue

        # Smooth distance-based weights with strict anatomical side isolation
        for v in mesh.vertices:
            p = v.co
            candidates: list[str] = []

            if "ForearmHand_L" in obj.name:
                candidates = ["Forearm.L", "Hand.L", "Thumb.L", "Index.L", "Middle.L", "Ring.L", "Pinky.L"]
            elif "ForearmHand_R" in obj.name:
                candidates = ["Forearm.R", "Hand.R", "Thumb.R", "Index.R", "Middle.R", "Ring.R", "Pinky.R"]
            elif "Boots" in obj.name or "Trousers_Legs" in obj.name:
                side = "L" if p.x >= 0.0 else "R"
                candidates = ["Pelvis", f"Thigh.{side}", f"Calf.{side}", f"Foot.{side}", f"Toe.{side}"]
            elif "Trousers_Pelvis" in obj.name or "Belt" in obj.name:
                side = "L" if p.x >= 0.0 else "R"
                candidates = ["Pelvis", "Spine", f"Thigh.{side}"]
            else:
                # Jacket torso / details / inner shirt
                if abs(p.x) > 0.21:
                    side = "L" if p.x >= 0.0 else "R"
                    candidates = [f"Clavicle.{side}", f"UpperArm.{side}", f"Forearm.{side}"]
                else:
                    side = "L" if p.x >= 0.0 else "R"
                    candidates = ["Pelvis", "Spine", "Chest", "Neck", f"Clavicle.{side}"]

            weights: list[tuple[str, float]] = []
            w_sum = 0.0
            for bname in candidates:
                a, b = bone_segments[bname]
                dist = _point_segment_dist(p, a, b)
                w = math.exp(-(dist * dist) / 0.0085)
                if w > 0.005:
                    weights.append((bname, w))
                    w_sum += w

            if w_sum <= 1e-6:
                fallback = candidates[0]
                vgroups[fallback].add([v.index], 1.0, "REPLACE")
            else:
                # Keep top 4 influences normalized
                weights.sort(key=lambda item: item[1], reverse=True)
                top = weights[:4]
                top_sum = sum(w for _, w in top)
                for bname, w in top:
                    vgroups[bname].add([v.index], w / top_sum, "REPLACE")


# ---------------------------------------------------------------------------
# Idle & Breathing Animations (Seamless Looping Actions + NLA Strips)
# ---------------------------------------------------------------------------

def _set_bone_rot_key(arm_obj: bpy.types.Object, bone_name: str, frame: int, euler_deg: tuple[float, float, float]) -> None:
    pb = arm_obj.pose.bones[bone_name]
    pb.rotation_mode = "XYZ"
    pb.rotation_euler = Euler(
        (math.radians(euler_deg[0]), math.radians(euler_deg[1]), math.radians(euler_deg[2])),
        "XYZ",
    )
    pb.keyframe_insert(data_path="rotation_euler", frame=frame)


def _set_bone_loc_key(arm_obj: bpy.types.Object, bone_name: str, frame: int, loc: tuple[float, float, float]) -> None:
    pb = arm_obj.pose.bones[bone_name]
    pb.location = Vector(loc)
    pb.keyframe_insert(data_path="location", frame=frame)


def _make_action_cyclic_and_push_nla(arm_obj: bpy.types.Object, action: bpy.types.Action, strip_name: str) -> None:
    if arm_obj.animation_data is None:
        arm_obj.animation_data_create()
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = strip_name
    strip = track.strips.new(strip_name, int(action.frame_range[0]), action)
    strip.extrapolation = "HOLD"


def create_animations(arm_obj: bpy.types.Object, echo_mat: bpy.types.Material) -> None:
    bpy.context.scene.render.fps = 24
    if arm_obj.animation_data is None:
        arm_obj.animation_data_create()

    # -----------------------------------------------------------------------
    # 1. Explorer_Idle (144 frames = 6.0s seamless loop @ 24fps)
    # Standing naturally on rocky ledge, weight shift, chest breathing,
    # subtle tower-observing head glance, relaxed arms, planted feet.
    # -----------------------------------------------------------------------
    idle_action = bpy.data.actions.new("Explorer_Idle")
    arm_obj.animation_data.action = idle_action

    # Keyframes at 1, 37, 73, 109, 145 (1 == 145 for seamless loop)
    key_frames = [1, 37, 73, 109, 145]
    for idx, f in enumerate(key_frames):
        phase = idx / 4.0  # 0, 0.25, 0.5, 0.75, 1.0
        sway = math.sin(phase * math.tau)          # -1..1 weight shift
        breath = math.sin(phase * math.tau * 2.0)  # 2 gentle breath cycles per 6s

        # Feet stay planted; tiny Pelvis vertical drop when knee softens keeps heels on Z=0
        _set_bone_loc_key(arm_obj, "Pelvis", f, (sway * 0.012, 0.0, -abs(sway) * 0.004))
        _set_bone_rot_key(arm_obj, "Pelvis", f, (0.5, sway * 1.4, -sway * 1.1))

        # Spine & Chest counter-balance + breathing expansion
        _set_bone_rot_key(arm_obj, "Spine", f, (-0.8 + breath * 0.9, -sway * 0.9, sway * 0.8))
        _set_bone_rot_key(arm_obj, "Chest", f, (-0.6 + breath * 1.4, -sway * 0.6, sway * 0.6))

        # Head & Neck calmly observing distant Resonance Tower (slight upward + right-left scan)
        look_yaw = math.sin(phase * math.tau + 0.4) * 5.5
        look_pitch = -2.8 + math.cos(phase * math.tau) * 1.4
        _set_bone_rot_key(arm_obj, "Neck", f, (look_pitch * 0.35, 0.0, look_yaw * 0.35))
        _set_bone_rot_key(arm_obj, "Head", f, (look_pitch * 0.65, sway * 0.6, look_yaw * 0.65))

        # Shoulders & relaxed arms (natural relaxed bend from A-pose toward comfortable stance)
        _set_bone_rot_key(arm_obj, "Clavicle.L", f, (0.0, -breath * 1.4, 0.0))
        _set_bone_rot_key(arm_obj, "Clavicle.R", f, (0.0, breath * 1.4, 0.0))

        # Bring arms naturally down closer to hips for relaxed explorer stance
        # (In bone-local XYZ, +Z swings UpperArm.L downward toward torso, -Z swings UpperArm.R downward)
        _set_bone_rot_key(arm_obj, "UpperArm.L", f, (-9.0 + breath * 0.8, 4.0, 28.0 + sway * 0.8))
        _set_bone_rot_key(arm_obj, "UpperArm.R", f, (-9.0 - breath * 0.8, -4.0, -28.0 + sway * 0.8))
        _set_bone_rot_key(arm_obj, "Forearm.L", f, (-14.0, 0.0, -4.0 + breath * 1.1))
        _set_bone_rot_key(arm_obj, "Forearm.R", f, (-14.0, 0.0, 4.0 - breath * 1.1))
        _set_bone_rot_key(arm_obj, "Hand.L", f, (0.0, 0.0, 5.0 + breath * 1.5))
        _set_bone_rot_key(arm_obj, "Hand.R", f, (0.0, 0.0, -5.0 - breath * 1.5))

        # Relaxed natural finger curl
        for fname, curl in (("Index", 14.0), ("Middle", 18.0), ("Ring", 22.0), ("Pinky", 26.0)):
            _set_bone_rot_key(arm_obj, f"{fname}.L", f, (curl + breath * 2.0, 0.0, 0.0))
            _set_bone_rot_key(arm_obj, f"{fname}.R", f, (curl + breath * 2.0, 0.0, 0.0))

        # Subtle knee & ankle compensation so feet remain planted flat on Z=0
        _set_bone_rot_key(arm_obj, "Thigh.L", f, (-1.2 + sway * 0.9, -sway * 1.2, 0.0))
        _set_bone_rot_key(arm_obj, "Thigh.R", f, (-1.2 - sway * 0.9, -sway * 1.2, 0.0))
        _set_bone_rot_key(arm_obj, "Calf.L", f, (2.2 - sway * 1.1, 0.0, 0.0))
        _set_bone_rot_key(arm_obj, "Calf.R", f, (2.2 + sway * 1.1, 0.0, 0.0))
        _set_bone_rot_key(arm_obj, "Foot.L", f, (-1.0 + sway * 0.2, sway * 1.0, 0.0))
        _set_bone_rot_key(arm_obj, "Foot.R", f, (-1.0 - sway * 0.2, sway * 1.0, 0.0))

    # Animate Echo Core emissive glow pulse (gentle breath 2.0 -> 3.6 -> 2.0)
    bsdf = echo_mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        em_in = bsdf.inputs["Emission Strength"]
        for f, val in ((1, 2.1), (37, 3.6), (73, 2.2), (109, 3.6), (145, 2.1)):
            em_in.default_value = val
            em_in.keyframe_insert(data_path="default_value", frame=f)

    # -----------------------------------------------------------------------
    # 2. Explorer_Breathing (96 frames = 4.0s subtle breathing-only cycle)
    # -----------------------------------------------------------------------
    breath_action = bpy.data.actions.new("Explorer_Breathing")
    arm_obj.animation_data.action = breath_action
    for f, bval in ((1, 0.0), (49, 1.0), (97, 0.0)):
        _set_bone_rot_key(arm_obj, "Spine", f, (-0.5 + bval * 1.1, 0.0, 0.0))
        _set_bone_rot_key(arm_obj, "Chest", f, (-0.4 + bval * 1.8, 0.0, 0.0))
        _set_bone_rot_key(arm_obj, "Clavicle.L", f, (0.0, -bval * 1.6, 0.0))
        _set_bone_rot_key(arm_obj, "Clavicle.R", f, (0.0, bval * 1.6, 0.0))
        _set_bone_rot_key(arm_obj, "UpperArm.L", f, (-9.0, 4.0, 28.0 + bval * 1.0))
        _set_bone_rot_key(arm_obj, "UpperArm.R", f, (-9.0, -4.0, -28.0 - bval * 1.0))
        _set_bone_rot_key(arm_obj, "Neck", f, (-0.5 - bval * 0.5, 0.0, 0.0))

    # Clear active action and push both actions to NLA tracks for clean glTF multi-clip export
    arm_obj.animation_data.action = None
    _make_action_cyclic_and_push_nla(arm_obj, idle_action, "Explorer_Idle")
    _make_action_cyclic_and_push_nla(arm_obj, breath_action, "Explorer_Breathing")

    # Set Explorer_Idle active for preview pose rendering
    arm_obj.animation_data.action = idle_action
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = 144
    bpy.context.scene.frame_set(37)


# ---------------------------------------------------------------------------
# Studio Lighting, Preview Renders & GLB Verification
# ---------------------------------------------------------------------------

def setup_studio_and_render(studio_col: bpy.types.Collection, arm_obj: bpy.types.Object) -> None:
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.image_settings.file_format = "PNG"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 1120
    scene.render.resolution_percentage = 100

    world = bpy.data.worlds.new("ExplorerPreviewWorld")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.16, 0.22, 0.25, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    # Studio ground plinth disc (excluded from GLB)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=1.25, depth=0.04, location=(0, 0, -0.02))
    ground = bpy.context.active_object
    ground.name = "Preview_Ground_Disc"
    g_mat = bpy.data.materials.new("M_PreviewGround")
    gb = g_mat.node_tree.nodes.get("Principled BSDF")
    if gb:
        gb.inputs["Base Color"].default_value = (0.14, 0.17, 0.15, 1.0)
        gb.inputs["Roughness"].default_value = 0.9
    ground.data.materials.append(g_mat)
    link_to_collection(ground, studio_col)

    sun_data = bpy.data.lights.new("Preview_KeySun", type="SUN")
    sun_data.energy = 3.0
    sun_data.color = (1.0, 0.92, 0.80)
    sun = bpy.data.objects.new("Preview_KeySun", sun_data)
    sun.rotation_euler = Euler((math.radians(54), math.radians(15), math.radians(-38)), "XYZ")
    link_to_collection(sun, studio_col)

    rim_data = bpy.data.lights.new("Preview_RimCyan", type="AREA")
    rim_data.energy = 140.0
    rim_data.size = 2.5
    rim_data.color = (0.62, 0.88, 1.0)
    rim = bpy.data.objects.new("Preview_RimCyan", rim_data)
    rim.location = (-1.8, 2.2, 1.8)
    link_to_collection(rim, studio_col)

    fill_data = bpy.data.lights.new("Preview_SoftFill", type="AREA")
    fill_data.energy = 65.0
    fill_data.size = 3.2
    fill_data.color = (0.88, 0.94, 0.98)
    fill = bpy.data.objects.new("Preview_SoftFill", fill_data)
    fill.location = (1.9, -2.0, 1.2)
    link_to_collection(fill, studio_col)

    target = bpy.data.objects.new("Preview_Target", None)
    target.location = (0.0, 0.0, 0.92)
    link_to_collection(target, studio_col)

    for lobj in (rim, fill):
        tr = lobj.constraints.new("TRACK_TO")
        tr.target = target
        tr.track_axis = "TRACK_NEGATIVE_Z"
        tr.up_axis = "UP_Y"

    cam_data = bpy.data.cameras.new("Preview_Camera")
    cam_data.lens = 52.0
    cam = bpy.data.objects.new("Preview_Camera", cam_data)
    link_to_collection(cam, studio_col)
    ctr = cam.constraints.new("TRACK_TO")
    ctr.target = target
    ctr.track_axis = "TRACK_NEGATIVE_Z"
    ctr.up_axis = "UP_Y"
    scene.camera = cam

    # Rest pose for Front, Back, Side orthographic-style checks
    arm_obj.data.pose_position = "REST"
    bpy.context.view_layer.update()

    views = [
        (PREVIEW_FRONT, (0.0, -3.35, 1.05)),
        (PREVIEW_BACK, (0.0, 3.35, 1.05)),
        (PREVIEW_SIDE, (-3.35, 0.0, 1.05)),
    ]
    for path, loc in views:
        cam.location = loc
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)

    # Idle pose (3/4-back view toward tower matching title-screen framing)
    arm_obj.data.pose_position = "POSE"
    scene.frame_set(37)
    bpy.context.view_layer.update()
    cam.location = (-1.9, 2.75, 1.15)
    scene.render.filepath = str(PREVIEW_IDLE)
    bpy.ops.render.render(write_still=True)


def export_character_glb(export_objs: list[bpy.types.Object]) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for obj in export_objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = export_objs[0]

    bpy.ops.export_scene.gltf(
        filepath=str(GLB_OUT),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
        export_tangents=True,
        export_skins=True,
        export_animations=True,
        export_nla_strips=True,
        export_animation_mode="NLA_TRACKS",
    )


def validate_saved_blend_and_glb() -> dict[str, object]:
    # 1. Re-open saved .blend in background and inspect mesh, armature, animations, and foot height
    bpy.ops.wm.open_mainfile(filepath=str(BLEND_OUT))
    arm = bpy.data.objects.get("Explorer_Armature")
    assert arm is not None and arm.type == "ARMATURE", "Missing Explorer_Armature in .blend"

    arm.data.pose_position = "POSE"
    bpy.context.scene.frame_set(1)
    bpy.context.view_layer.update()
    f1_foot_z = (arm.matrix_world @ arm.pose.bones["Foot.L"].tail).z

    bpy.context.scene.frame_set(73)
    bpy.context.view_layer.update()
    f73_foot_z = (arm.matrix_world @ arm.pose.bones["Foot.L"].tail).z

    bpy.context.scene.frame_set(145)
    bpy.context.view_layer.update()
    f145_foot_z = (arm.matrix_world @ arm.pose.bones["Foot.L"].tail).z

    # Check total character height in rest pose
    char_meshes = [
        o for o in bpy.data.objects
        if o.type == "MESH" and o.name.startswith("Explorer_")
    ]
    min_z = float("inf")
    max_z = float("-inf")
    for o in char_meshes:
        for c in o.bound_box:
            wz = (o.matrix_world @ Vector(c)).z
            min_z = min(min_z, wz)
            max_z = max(max_z, wz)

    blend_report = {
        "blend_size_bytes": BLEND_OUT.stat().st_size,
        "armature_bones": len(arm.data.bones),
        "actions": [a.name for a in bpy.data.actions],
        "foot_tail_z_f1_f73_f145": [round(f1_foot_z, 4), round(f73_foot_z, 4), round(f145_foot_z, 4)],
        "height_bounds_m": [round(min_z, 3), round(max_z, 3)],
    }

    # 2. Re-import exported GLB into a clean factory scene and inspect
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(GLB_OUT))

    glb_meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    glb_arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    total_verts = 0
    total_tris = 0
    for o in glb_meshes:
        o.data.calc_loop_triangles()
        total_verts += len(o.data.vertices)
        total_tris += len(o.data.loop_triangles)

    glb_report = {
        "glb_size_bytes": GLB_OUT.stat().st_size,
        "mesh_count": len(glb_meshes),
        "armature_count": len(glb_arms),
        "armature_bones": len(glb_arms[0].data.bones) if glb_arms else 0,
        "total_vertices": total_verts,
        "total_triangles": total_tris,
        "materials": [m.name for m in bpy.data.materials],
        "textures": [(img.name, list(img.size)) for img in bpy.data.images],
        "animations": [a.name for a in bpy.data.actions],
    }

    return {"blend": blend_report, "glb": glb_report}


def main() -> None:
    ensure_dirs()
    clear_scene()

    char_col = get_or_create_collection("Explorer_Character_V01")
    studio_col = get_or_create_collection("Studio_Preview")

    mats = create_character_materials()
    mesh_objs: list[bpy.types.Object] = []
    mesh_objs.extend(build_head_and_hair(mats, char_col))
    mesh_objs.extend(build_arms_and_hands(mats, char_col))
    mesh_objs.extend(build_jacket_and_shirt(mats, char_col))
    mesh_objs.extend(build_trousers_and_boots(mats, char_col))
    mesh_objs.extend(build_backpack_and_echo_devices(mats, char_col))

    arm_obj = create_humanoid_armature(char_col)
    apply_modifiers_and_skin_weights(arm_obj, mesh_objs)
    create_animations(arm_obj, mats["echo"])

    # Ensure clean scene state & save editable .blend
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))

    # Render front, back, side, and idle pose previews
    setup_studio_and_render(studio_col, arm_obj)

    # Export GLB with character meshes + armature + animations
    arm_obj.data.pose_position = "POSE"
    bpy.context.scene.frame_set(1)
    bpy.context.view_layer.update()
    export_character_glb([arm_obj, *mesh_objs])

    validation = validate_saved_blend_and_glb()
    print("HERO_VALIDATION:", validation)


if __name__ == "__main__":
    main()
