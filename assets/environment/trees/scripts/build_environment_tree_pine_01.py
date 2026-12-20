"""
Build script for Environment Asset 001: Forest Pine Tree (environment_tree_pine_01).
Targets Blender 5.3.1 headless execution:
  D:\blender.exe --background --python assets/environment/trees/scripts/build_environment_tree_pine_01.py

Outputs:
  - assets/environment/trees/models/environment_tree_pine_01.blend
  - public/assets/models/environment_tree_pine_01.glb
  - assets/environment/trees/references/environment_tree_pine_01_preview.png
"""

from __future__ import annotations

import math
import os
import random
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector


# Resolve repository root relative to this script:
# <repo>/assets/environment/trees/scripts/build_environment_tree_pine_01.py
SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parents[3]

BLEND_OUT = REPO_ROOT / "assets" / "environment" / "trees" / "models" / "environment_tree_pine_01.blend"
GLB_OUT = REPO_ROOT / "public" / "assets" / "models" / "environment_tree_pine_01.glb"
PREVIEW_OUT = REPO_ROOT / "assets" / "environment" / "trees" / "references" / "environment_tree_pine_01_preview.png"

# Diagnostic inspection renders (written only if EOTW_DIAG_DIR env var is set)
DIAG_DIR_ENV = os.environ.get("EOTW_DIAG_DIR")
DIAG_DIR = Path(DIAG_DIR_ENV) if DIAG_DIR_ENV else None


def ensure_dirs() -> None:
    BLEND_OUT.parent.mkdir(parents=True, exist_ok=True)
    GLB_OUT.parent.mkdir(parents=True, exist_ok=True)
    PREVIEW_OUT.parent.mkdir(parents=True, exist_ok=True)
    if DIAG_DIR:
        DIAG_DIR.mkdir(parents=True, exist_ok=True)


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
# Procedural seamless PBR image texture generation (numpy -> packed bpy.data.images)
# ---------------------------------------------------------------------------

def _tileable_fbm(size: int, octaves: list[tuple[int, int, float]], seed: int) -> np.ndarray:
    """Generates a deterministic, seamlessly tileable 2D value-noise FBM field in [0, 1]."""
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

    field = acc / max(weight_sum, 1e-6)
    fmin = float(field.min())
    fmax = float(field.max())
    return (field - fmin) / max(fmax - fmin, 1e-6)


def _height_to_normal_rgba(height: np.ndarray, strength: float) -> np.ndarray:
    """Converts a tileable [0, 1] heightfield to a tangent-space normal RGBA array."""
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength

    nx = -dx
    ny = -dy
    nz = np.ones_like(height)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)

    rgba = np.empty((height.shape[0], height.shape[1], 4), dtype=np.float32)
    rgba[..., 0] = (nx * inv_len) * 0.5 + 0.5
    rgba[..., 1] = (ny * inv_len) * 0.5 + 0.5
    rgba[..., 2] = (nz * inv_len) * 0.5 + 0.5
    rgba[..., 3] = 1.0
    return rgba


def _create_packed_image(name: str, rgba: np.ndarray, colorspace: str) -> bpy.types.Image:
    h, w, _ = rgba.shape
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = colorspace
    img.pixels.foreach_set(np.clip(rgba, 0.0, 1.0).ravel())
    img.pack()
    return img


def create_bark_textures(size: int = 512) -> tuple[bpy.types.Image, bpy.types.Image, bpy.types.Image]:
    """Generates stylized furrowed pine bark albedo, roughness, and normal images."""
    # Elongated vertical plates + horizontal bark cracks
    plates = _tileable_fbm(
        size,
        [(14, 3, 0.45), (28, 6, 0.30), (56, 14, 0.16), (96, 36, 0.09)],
        seed=101,
    )
    fine = _tileable_fbm(
        size,
        [(32, 16, 0.5), (64, 32, 0.3), (128, 64, 0.2)],
        seed=202,
    )

    # Carve crisp bark furrows between raised plates
    furrows = np.power(np.clip((plates - 0.18) / 0.82, 0.0, 1.0), 0.72)
    height = np.clip(furrows * 0.78 + fine * 0.22, 0.0, 1.0)

    # Warm cedar/pine brown plates with dark umber crevices & subtle lichen variation
    crevice_rgb = np.array([0.075, 0.048, 0.032], dtype=np.float32)
    plate_rgb = np.array([0.33, 0.21, 0.13], dtype=np.float32)
    highlight_rgb = np.array([0.44, 0.30, 0.19], dtype=np.float32)

    albedo = np.empty((size, size, 4), dtype=np.float32)
    t_plate = np.clip((height - 0.25) / 0.55, 0.0, 1.0)[..., None]
    t_high = np.clip((height - 0.72) / 0.28, 0.0, 1.0)[..., None]

    rgb = crevice_rgb + (plate_rgb - crevice_rgb) * t_plate
    rgb = rgb + (highlight_rgb - rgb) * (t_high * 0.65)
    # Subtle desaturated olive-lichen flecks on raised plates
    lichen = np.clip((fine - 0.68) / 0.32, 0.0, 1.0) * np.clip(plates - 0.4, 0.0, 1.0)
    rgb = rgb * (1.0 - lichen[..., None] * 0.35) + np.array([0.19, 0.24, 0.14], dtype=np.float32) * (lichen[..., None] * 0.35)

    albedo[..., :3] = np.clip(rgb, 0.0, 1.0)
    albedo[..., 3] = 1.0

    roughness_val = np.clip(0.95 - height * 0.17, 0.74, 0.97)
    roughness = np.empty((size, size, 4), dtype=np.float32)
    roughness[..., 0] = 0.0
    roughness[..., 1] = roughness_val  # glTF Roughness = Green channel
    roughness[..., 2] = 0.0            # glTF Metallic = Blue channel (dielectric)
    roughness[..., 3] = 1.0

    normal = _height_to_normal_rgba(height, strength=4.2)

    return (
        _create_packed_image("T_PineBark_BaseColor", albedo, "sRGB"),
        _create_packed_image("T_PineBark_Roughness", roughness, "Non-Color"),
        _create_packed_image("T_PineBark_Normal", normal, "Non-Color"),
    )


def create_foliage_textures(size: int = 512) -> tuple[bpy.types.Image, bpy.types.Image, bpy.types.Image]:
    """Generates stylized pine needle cluster albedo, roughness, and normal images."""
    needle_grain = _tileable_fbm(
        size,
        [(18, 8, 0.35), (40, 18, 0.32), (84, 42, 0.21), (140, 96, 0.12)],
        seed=303,
    )
    clumps = _tileable_fbm(
        size,
        [(6, 6, 0.50), (14, 14, 0.32), (28, 28, 0.18)],
        seed=404,
    )

    height = np.clip(needle_grain * 0.65 + clumps * 0.35, 0.0, 1.0)

    deep_needle = np.array([0.075, 0.185, 0.088], dtype=np.float32)
    mid_needle = np.array([0.145, 0.315, 0.145], dtype=np.float32)
    tip_needle = np.array([0.235, 0.435, 0.195], dtype=np.float32)

    t1 = np.clip(height / 0.6, 0.0, 1.0)[..., None]
    t2 = np.clip((height - 0.55) / 0.45, 0.0, 1.0)[..., None]

    rgb = deep_needle + (mid_needle - deep_needle) * t1
    rgb = rgb + (tip_needle - rgb) * (t2 * 0.72)

    albedo = np.empty((size, size, 4), dtype=np.float32)
    albedo[..., :3] = np.clip(rgb, 0.0, 1.0)
    albedo[..., 3] = 1.0

    roughness_val = np.clip(0.88 - height * 0.16, 0.68, 0.92)
    roughness = np.empty((size, size, 4), dtype=np.float32)
    roughness[..., 0] = 0.0
    roughness[..., 1] = roughness_val  # glTF Roughness = Green channel
    roughness[..., 2] = 0.0            # glTF Metallic = Blue channel (dielectric)
    roughness[..., 3] = 1.0

    normal = _height_to_normal_rgba(height, strength=2.4)

    return (
        _create_packed_image("T_PineFoliage_BaseColor", albedo, "sRGB"),
        _create_packed_image("T_PineFoliage_Roughness", roughness, "Non-Color"),
        _create_packed_image("T_PineFoliage_Normal", normal, "Non-Color"),
    )


# ---------------------------------------------------------------------------
# PBR Materials (glTF-compatible node graphs)
# ---------------------------------------------------------------------------

def create_bark_material() -> bpy.types.Material:
    base_img, rough_img, norm_img = create_bark_textures(512)
    mat = bpy.data.materials.new(name="M_PineBark_01")
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (500, 0)

    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (180, 0)
    bsdf.inputs["Specular IOR Level"].default_value = 0.18
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_base = nodes.new("ShaderNodeTexImage")
    tex_base.image = base_img
    tex_base.location = (-360, 220)

    # Multiply with subtle vertex color AO/moss near roots
    vcol = nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    vcol.location = (-360, 440)

    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    mix.location = (-80, 260)

    links.new(tex_base.outputs["Color"], mix.inputs["A"])
    links.new(vcol.outputs["Color"], mix.inputs["B"])
    links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])

    tex_rough = nodes.new("ShaderNodeTexImage")
    tex_rough.image = rough_img
    tex_rough.location = (-360, -40)
    links.new(tex_rough.outputs["Color"], bsdf.inputs["Roughness"])

    tex_norm = nodes.new("ShaderNodeTexImage")
    tex_norm.image = norm_img
    tex_norm.location = (-360, -300)

    norm_map = nodes.new("ShaderNodeNormalMap")
    norm_map.inputs["Strength"].default_value = 0.75
    norm_map.location = (-80, -300)
    links.new(tex_norm.outputs["Color"], norm_map.inputs["Color"])
    links.new(norm_map.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def create_foliage_material() -> bpy.types.Material:
    base_img, rough_img, norm_img = create_foliage_textures(512)
    mat = bpy.data.materials.new(name="M_PineFoliage_01")
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (520, 0)

    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (200, 0)
    bsdf.inputs["Specular IOR Level"].default_value = 0.22
    bsdf.inputs["Subsurface Weight"].default_value = 0.08
    bsdf.inputs["Subsurface Scale"].default_value = 0.04
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_base = nodes.new("ShaderNodeTexImage")
    tex_base.image = base_img
    tex_base.location = (-380, 220)

    vcol = nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    vcol.location = (-380, 440)

    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    mix.location = (-80, 260)

    links.new(tex_base.outputs["Color"], mix.inputs["A"])
    links.new(vcol.outputs["Color"], mix.inputs["B"])
    links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])

    tex_rough = nodes.new("ShaderNodeTexImage")
    tex_rough.image = rough_img
    tex_rough.location = (-380, -40)
    links.new(tex_rough.outputs["Color"], bsdf.inputs["Roughness"])

    tex_norm = nodes.new("ShaderNodeTexImage")
    tex_norm.image = norm_img
    tex_norm.location = (-380, -300)

    norm_map = nodes.new("ShaderNodeNormalMap")
    norm_map.inputs["Strength"].default_value = 0.5
    norm_map.location = (-80, -300)
    links.new(tex_norm.outputs["Color"], norm_map.inputs["Color"])
    links.new(norm_map.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


# ---------------------------------------------------------------------------
# Mesh Builders (bmesh)
# ---------------------------------------------------------------------------

def trunk_center_offset(z: float) -> tuple[float, float]:
    """Subtle natural S-bend along the main trunk."""
    t = max(0.0, min(1.0, z / 6.0))
    dx = math.sin(t * math.pi * 1.15) * 0.085 - math.sin(t * math.pi * 2.2) * 0.025
    dy = math.sin(t * math.pi * 0.9 + 0.6) * 0.06 - 0.03 * t
    return dx, dy


def build_trunk_mesh(mat: bpy.types.Material, col: bpy.types.Collection) -> bpy.types.Object:
    """Builds a flared, gently curved, UV-mapped pine trunk grounded at Z=0."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    col_layer = bm.loops.layers.color.new("Col")

    # (z, base_radius, root_flare_strength)
    rings_spec = [
        (0.00, 0.255, 1.00),
        (0.14, 0.228, 0.72),
        (0.34, 0.202, 0.38),
        (0.62, 0.184, 0.12),
        (1.05, 0.172, 0.00),
        (1.55, 0.160, 0.00),
        (2.10, 0.146, 0.00),
        (2.65, 0.132, 0.00),
        (3.20, 0.118, 0.00),
        (3.75, 0.103, 0.00),
        (4.30, 0.088, 0.00),
        (4.85, 0.072, 0.00),
        (5.40, 0.055, 0.00),
        (5.95, 0.034, 0.00),
    ]
    radial_segs = 12
    ring_verts: list[list[bmesh.types.BMVert]] = []

    for r_idx, (z, base_r, flare) in enumerate(rings_spec):
        cx, cy = trunk_center_offset(z)
        row: list[bmesh.types.BMVert] = []
        for s in range(radial_segs):
            ang = (s / radial_segs) * math.tau
            # 5 organic root buttress lobes near the ground
            root_lobe = max(0.0, math.cos(ang * 5.0 + 0.4)) ** 2
            organic = 1.0 + 0.045 * math.sin(ang * 3.0 + z * 2.1)
            r = base_r * organic + flare * 0.125 * root_lobe
            vx = cx + math.cos(ang) * r
            vy = cy + math.sin(ang) * r
            row.append(bm.verts.new((vx, vy, z)))
        ring_verts.append(row)

    bm.verts.ensure_lookup_table()

    for r_idx in range(len(ring_verts) - 1):
        z0 = rings_spec[r_idx][0]
        z1 = rings_spec[r_idx + 1][0]
        v0_uv = z0 * 0.72
        v1_uv = z1 * 0.72

        # Subtle root darkening / mossy base shading
        c0 = 0.62 + 0.38 * min(1.0, z0 / 0.9)
        c1 = 0.62 + 0.38 * min(1.0, z1 / 0.9)

        for s in range(radial_segs):
            s_next = (s + 1) % radial_segs
            u0 = (s / radial_segs) * 2.0
            u1 = ((s + 1) / radial_segs) * 2.0

            va = ring_verts[r_idx][s]
            vb = ring_verts[r_idx][s_next]
            vc = ring_verts[r_idx + 1][s_next]
            vd = ring_verts[r_idx + 1][s]

            face = bm.faces.new((va, vb, vc, vd))
            face.smooth = True

            uvs = [(u0, v0_uv), (u1, v0_uv), (u1, v1_uv), (u0, v1_uv)]
            cols = [
                (c0 * 0.92, c0, c0 * 0.90, 1.0),
                (c0 * 0.92, c0, c0 * 0.90, 1.0),
                (c1 * 0.96, c1, c1 * 0.95, 1.0),
                (c1 * 0.96, c1, c1 * 0.95, 1.0),
            ]
            for loop, uv, col_val in zip(face.loops, uvs, cols):
                loop[uv_layer].uv = uv
                loop[col_layer] = col_val

    # Cap top & bottom cleanly and triangulate caps for clean glTF tangent calculation
    bottom_face = bm.faces.new(list(reversed(ring_verts[0])))
    for loop in bottom_face.loops:
        loop[uv_layer].uv = (0.5, 0.0)
        loop[col_layer] = (0.55, 0.58, 0.52, 1.0)

    top_face = bm.faces.new(ring_verts[-1])
    for loop in top_face.loops:
        loop[uv_layer].uv = (0.5, 4.0)
        loop[col_layer] = (1.0, 1.0, 1.0, 1.0)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new("Pine_Trunk_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("Pine_Trunk", mesh)
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


def _add_branch_tube(
    bm: bmesh.types.BMVertSeq | bmesh.types.BMesh,
    uv_layer: bmesh.types.BMLayerItem,
    col_layer: bmesh.types.BMLayerItem,
    points: list[Vector],
    radii: list[float],
    radial_segs: int = 6,
) -> None:
    """Appends a tapered, bent wooden branch tube into an existing bmesh."""
    assert isinstance(bm, bmesh.types.BMesh)
    rings: list[list[bmesh.types.BMVert]] = []
    world_up = Vector((0.0, 0.0, 1.0))

    for i, pt in enumerate(points):
        if i == 0:
            tangent = (points[1] - points[0]).normalized()
        elif i == len(points) - 1:
            tangent = (points[-1] - points[-2]).normalized()
        else:
            tangent = (points[i + 1] - points[i - 1]).normalized()

        side = tangent.cross(world_up)
        if side.length < 1e-4:
            side = Vector((1.0, 0.0, 0.0))
        else:
            side.normalize()
        up = side.cross(tangent).normalized()

        r = radii[i]
        row: list[bmesh.types.BMVert] = []
        for s in range(radial_segs):
            ang = (s / radial_segs) * math.tau
            offset = (side * math.cos(ang) + up * math.sin(ang)) * r
            row.append(bm.verts.new(pt + offset))
        rings.append(row)

    for i in range(len(rings) - 1):
        v0 = i * 0.45
        v1 = (i + 1) * 0.45
        c0 = 0.72 + 0.28 * (i / max(1, len(rings) - 1))
        c1 = 0.72 + 0.28 * ((i + 1) / max(1, len(rings) - 1))
        for s in range(radial_segs):
            s_next = (s + 1) % radial_segs
            u0 = s / radial_segs
            u1 = (s + 1) / radial_segs
            face = bm.faces.new(
                (rings[i][s], rings[i][s_next], rings[i + 1][s_next], rings[i + 1][s])
            )
            face.smooth = True
            for loop, uv, c in zip(
                face.loops,
                [(u0, v0), (u1, v0), (u1, v1), (u0, v1)],
                [(c0, c0, c0, 1.0), (c0, c0, c0, 1.0), (c1, c1, c1, 1.0), (c1, c1, c1, 1.0)],
            ):
                loop[uv_layer].uv = uv
                loop[col_layer] = c

    tip_face = bm.faces.new(rings[-1])
    for loop in tip_face.loops:
        loop[uv_layer].uv = (0.5, 1.0)
        loop[col_layer] = (0.9, 0.9, 0.9, 1.0)
    bmesh.ops.triangulate(bm, faces=[tip_face])


def _add_sculpted_bough_pad(
    bm: bmesh.types.BMesh,
    uv_layer: bmesh.types.BMLayerItem,
    col_layer: bmesh.types.BMLayerItem,
    origin: Vector,
    azimuth: float,
    pitch: float,
    roll: float,
    length: float,
    width: float,
    thickness: float,
    droop: float,
    tier_tint: float,
    rng: random.Random,
) -> None:
    """
    Creates an organic, serrated pine-needle bough spray cluster
    (flattened needle-fan silhouette with drooping outer tips) anchored at `origin`.
    """
    rot = Euler((pitch, roll, azimuth), "ZYX").to_matrix().to_4x4()
    xform = Matrix.Translation(origin) @ rot

    # 6 cross-section points + 4 stations keeps each pine bough sharp and browser-optimized
    cross_steps = 6
    stations = [
        # (t_dist, w_scale, h_scale, z_droop, serration)
        (0.05, 0.18, 0.30, 0.00, 0.00),
        (0.36, 0.78, 0.85, 0.03, 0.22),
        (0.70, 1.00, 0.88, -droop * 0.42, 0.32),
        (0.92, 0.52, 0.46, -droop * 0.88, 0.24),
    ]

    station_rings: list[list[bmesh.types.BMVert]] = []
    station_meta: list[tuple[float, float]] = []

    for s_idx, (t_dist, w_scale, h_scale, z_off, serration) in enumerate(stations):
        y_local = t_dist * length
        ring: list[bmesh.types.BMVert] = []
        for k in range(cross_steps):
            theta = (k / cross_steps) * math.tau
            rx = math.cos(theta)
            rz = math.sin(theta)
            if rz < 0:
                rz *= 0.40
            else:
                rz = math.pow(rz, 0.75) * 1.15

            # Sawtooth pine-needle spray silhouette along width & length
            zig = 1.0 if (s_idx % 2 == 0) else -1.0
            needle_fan = 1.0 + serration * (0.65 * math.sin(theta * 5.0 + s_idx * 1.4) + 0.35 * zig * abs(rx))
            jitter = 1.0 + rng.uniform(-0.06, 0.06)

            lx = rx * (width * 0.5 * w_scale) * needle_fan * jitter
            ly = y_local + (abs(rx) * -0.14 * length * t_dist) + rng.uniform(-0.02, 0.02)
            lz = z_off + rz * (thickness * 0.5 * h_scale) * jitter
            lz -= (abs(rx) ** 1.4) * droop * 0.32 * t_dist

            world_pt = xform @ Vector((lx, ly, lz))
            ring.append(bm.verts.new(world_pt))
        station_rings.append(ring)
        station_meta.append((t_dist, 0.70 + 0.30 * t_dist))

    tip_pt = xform @ Vector((
        rng.uniform(-0.04, 0.04) * width,
        length * 1.06,
        -droop * 1.05,
    ))
    tip_vert = bm.verts.new(tip_pt)

    stem_pt = xform @ Vector((0.0, 0.0, 0.0))
    stem_vert = bm.verts.new(stem_pt)

    def vert_color(t_dist: float, is_top: bool) -> tuple[float, float, float, float]:
        shade = 0.48 + 0.46 * t_dist
        if is_top:
            shade += 0.14
        else:
            shade -= 0.14
        shade *= tier_tint
        shade = max(0.32, min(1.0, shade))
        return (shade * 0.92, min(1.0, shade * 1.05), shade * 0.86, 1.0)

    for k in range(cross_steps):
        k_next = (k + 1) % cross_steps
        f = bm.faces.new((stem_vert, station_rings[0][k_next], station_rings[0][k]))
        f.smooth = True
        for loop in f.loops:
            loop[uv_layer].uv = (0.25, 0.25)
            loop[col_layer] = vert_color(0.04, False)

    for s_idx in range(len(station_rings) - 1):
        t0 = station_meta[s_idx][0]
        t1 = station_meta[s_idx + 1][0]
        for k in range(cross_steps):
            k_next = (k + 1) % cross_steps
            va = station_rings[s_idx][k]
            vb = station_rings[s_idx][k_next]
            vc = station_rings[s_idx + 1][k_next]
            vd = station_rings[s_idx + 1][k]

            f = bm.faces.new((va, vb, vc, vd))
            f.smooth = True

            is_top = math.sin((k / cross_steps) * math.tau) > -0.1
            u0 = (k / cross_steps) * 1.5
            u1 = ((k + 1) / cross_steps) * 1.5
            for loop, uv, td in zip(
                f.loops,
                [(u0, t0 * 1.4), (u1, t0 * 1.4), (u1, t1 * 1.4), (u0, t1 * 1.4)],
                [t0, t0, t1, t1],
            ):
                loop[uv_layer].uv = uv
                loop[col_layer] = vert_color(td, is_top)

    last_ring = station_rings[-1]
    for k in range(cross_steps):
        k_next = (k + 1) % cross_steps
        f = bm.faces.new((last_ring[k], last_ring[k_next], tip_vert))
        f.smooth = True
        is_top = math.sin((k / cross_steps) * math.tau) > -0.1
        for loop in f.loops:
            loop[uv_layer].uv = (0.75, 0.95)
            loop[col_layer] = vert_color(1.0, is_top)


def build_branches_and_foliage(
    bark_mat: bpy.types.Material,
    foliage_mat: bpy.types.Material,
    col: bpy.types.Collection,
) -> tuple[bpy.types.Object, bpy.types.Object]:
    """
    Constructs irregular, natural pine branch whorls and lush layered pine-spray
    foliage clusters (total tree height ~6.3m).
    """
    rng = random.Random(20260410)

    bm_branches = bmesh.new()
    br_uv = bm_branches.loops.layers.uv.new("UVMap")
    br_col = bm_branches.loops.layers.color.new("Col")

    bm_foliage = bmesh.new()
    fol_uv = bm_foliage.loops.layers.uv.new("UVMap")
    fol_col = bm_foliage.loops.layers.color.new("Col")

    # 7 staggered branch tiers for lush pine silhouette at browser-friendly polycount (~5k tris)
    # (z_base, num_limbs, limb_len, base_radius, slope_angle, bough_scale, tier_tint)
    whorls = [
        (1.80, 4, 1.44, 0.064, -0.20, 1.10, 0.82),
        (2.38, 5, 1.32, 0.056, -0.14, 1.04, 0.86),
        (2.98, 4, 1.18, 0.049, -0.08, 0.96, 0.90),
        (3.58, 4, 1.02, 0.042, -0.02, 0.88, 0.94),
        (4.16, 4, 0.84, 0.036,  0.06, 0.78, 0.98),
        (4.72, 4, 0.64, 0.029,  0.16, 0.66, 1.02),
        (5.26, 3, 0.44, 0.022,  0.30, 0.52, 1.06),
    ]

    for w_idx, (z_base, num_limbs, limb_len, base_r, slope_ang, b_scale, tier_tint) in enumerate(whorls):
        phase_offset = w_idx * 0.68 + rng.uniform(-0.15, 0.15)

        for i in range(num_limbs):
            az = phase_offset + (i / num_limbs) * math.tau + rng.uniform(-0.22, 0.22)
            z_start = z_base + rng.uniform(-0.08, 0.10)
            cx, cy = trunk_center_offset(z_start)
            start = Vector((cx, cy, z_start))

            dir_xy = Vector((math.cos(az), math.sin(az), 0.0))
            len_var = limb_len * rng.uniform(0.84, 1.15)

            p0 = start + dir_xy * 0.02
            p1 = start + dir_xy * (len_var * 0.36) + Vector((0, 0, math.sin(slope_ang) * len_var * 0.22))
            p2 = start + dir_xy * (len_var * 0.72) + Vector((0, 0, math.sin(slope_ang) * len_var * 0.52 - 0.05))
            p3 = start + dir_xy * len_var + Vector((0, 0, math.sin(slope_ang + 0.14) * len_var * 0.82))

            _add_branch_tube(
                bm_branches,
                br_uv,
                br_col,
                [p0, p1, p2, p3],
                [base_r, base_r * 0.72, base_r * 0.45, base_r * 0.20],
                radial_segs=6,
            )

            bough_az = az - math.pi * 0.5

            # Main terminal pine-spray bough fan (sharper, narrower aspect ratio)
            _add_sculpted_bough_pad(
                bm_foliage,
                fol_uv,
                fol_col,
                origin=p2.lerp(p3, 0.25),
                azimuth=bough_az + rng.uniform(-0.12, 0.12),
                pitch=slope_ang * 0.6 + rng.uniform(-0.08, 0.06),
                roll=rng.uniform(-0.10, 0.10),
                length=0.98 * b_scale * rng.uniform(0.90, 1.12),
                width=0.62 * b_scale * rng.uniform(0.88, 1.12),
                thickness=0.28 * b_scale,
                droop=0.22 * b_scale,
                tier_tint=tier_tint,
                rng=rng,
            )

            # Secondary overlapping upper-mid bough tuft to break flat silhouettes
            _add_sculpted_bough_pad(
                bm_foliage,
                fol_uv,
                fol_col,
                origin=p1.lerp(p2, 0.55) + Vector((0, 0, 0.08 * b_scale)),
                azimuth=bough_az + rng.uniform(-0.24, 0.24),
                pitch=slope_ang * 0.35 + 0.14,
                roll=rng.uniform(-0.15, 0.15),
                length=0.72 * b_scale,
                width=0.52 * b_scale,
                thickness=0.26 * b_scale,
                droop=0.14 * b_scale,
                tier_tint=tier_tint * 1.03,
                rng=rng,
            )

            # Lateral left/right needle sprays fanning off the main limb
            for side_sign in (-1.0, 1.0):
                if w_idx >= 4 and side_sign < 0 and rng.random() < 0.45:
                    continue
                side_origin = p1.lerp(p2, 0.55 + rng.uniform(-0.12, 0.12))
                _add_sculpted_bough_pad(
                    bm_foliage,
                    fol_uv,
                    fol_col,
                    origin=side_origin,
                    azimuth=bough_az + side_sign * rng.uniform(0.48, 0.78),
                    pitch=slope_ang * 0.45 + rng.uniform(-0.08, 0.08),
                    roll=side_sign * rng.uniform(0.10, 0.22),
                    length=0.74 * b_scale * rng.uniform(0.86, 1.10),
                    width=0.46 * b_scale * rng.uniform(0.86, 1.10),
                    thickness=0.24 * b_scale,
                    droop=0.16 * b_scale,
                    tier_tint=tier_tint * 0.94,
                    rng=rng,
                )

    # Upper crown ascending pine sprays + tapered apex leader cluster (~6.3m height)
    apex_cx, apex_cy = trunk_center_offset(5.75)
    for k in range(5):
        az = k * (math.tau / 5.0) + rng.uniform(-0.18, 0.18)
        _add_sculpted_bough_pad(
            bm_foliage,
            fol_uv,
            fol_col,
            origin=Vector((apex_cx, apex_cy, 5.64 + rng.uniform(-0.06, 0.08))),
            azimuth=az - math.pi * 0.5,
            pitch=0.68 + rng.uniform(-0.08, 0.08),
            roll=rng.uniform(-0.10, 0.10),
            length=0.52 * rng.uniform(0.92, 1.08),
            width=0.30,
            thickness=0.20,
            droop=0.06,
            tier_tint=1.06,
            rng=rng,
        )

    for k in range(4):
        az = k * (math.tau / 4.0) + 0.35
        _add_sculpted_bough_pad(
            bm_foliage,
            fol_uv,
            fol_col,
            origin=Vector((apex_cx, apex_cy, 5.88)),
            azimuth=az - math.pi * 0.5,
            pitch=1.22,
            roll=rng.uniform(-0.08, 0.08),
            length=0.46,
            width=0.20,
            thickness=0.15,
            droop=0.02,
            tier_tint=1.08,
            rng=rng,
        )

    bmesh.ops.recalc_face_normals(bm_branches, faces=bm_branches.faces)
    bmesh.ops.recalc_face_normals(bm_foliage, faces=bm_foliage.faces)
    bmesh.ops.triangulate(bm_branches, faces=bm_branches.faces)
    bmesh.ops.triangulate(bm_foliage, faces=bm_foliage.faces)

    br_mesh = bpy.data.meshes.new("Pine_Branches_Mesh")
    bm_branches.to_mesh(br_mesh)
    bm_branches.free()

    fol_mesh = bpy.data.meshes.new("Pine_Foliage_Mesh")
    bm_foliage.to_mesh(fol_mesh)
    bm_foliage.free()

    branches_obj = bpy.data.objects.new("Pine_Branches", br_mesh)
    branches_obj.data.materials.append(bark_mat)
    link_to_collection(branches_obj, col)

    foliage_obj = bpy.data.objects.new("Pine_Foliage", fol_mesh)
    foliage_obj.data.materials.append(foliage_mat)
    link_to_collection(foliage_obj, col)

    return branches_obj, foliage_obj


def apply_all_transforms(objs: list[bpy.types.Object]) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


# ---------------------------------------------------------------------------
# Studio Lighting, Preview Rendering & GLB Validation
# ---------------------------------------------------------------------------

def setup_preview_studio(studio_col: bpy.types.Collection) -> tuple[bpy.types.Object, bpy.types.Object]:
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.image_settings.file_format = "PNG"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 960
    scene.render.resolution_percentage = 100

    # Atmospheric forest sky world backdrop
    world = bpy.data.worlds.new("PinePreviewWorld")
    scene.world = world
    nt = world.node_tree
    bg = nt.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.34, 0.45, 0.47, 1.0)
        bg.inputs["Strength"].default_value = 0.9

    # Subtle ground disc for preview shadow grounding (excluded from GLB export)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=3.5, depth=0.04, location=(0, 0, -0.02))
    ground = bpy.context.active_object
    ground.name = "Preview_Ground_Disc"
    g_mat = bpy.data.materials.new("M_PreviewGround")
    g_bsdf = g_mat.node_tree.nodes.get("Principled BSDF")
    if g_bsdf:
        g_bsdf.inputs["Base Color"].default_value = (0.14, 0.22, 0.13, 1.0)
        g_bsdf.inputs["Roughness"].default_value = 0.92
    ground.data.materials.append(g_mat)
    link_to_collection(ground, studio_col)

    # Warm key sun light
    sun_data = bpy.data.lights.new(name="Preview_SunKey", type="SUN")
    sun_data.energy = 3.2
    sun_data.color = (1.0, 0.93, 0.80)
    sun_obj = bpy.data.objects.new("Preview_SunKey", sun_data)
    sun_obj.rotation_euler = Euler((math.radians(48), math.radians(18), math.radians(-38)), "XYZ")
    link_to_collection(sun_obj, studio_col)

    # Cool rim fill light
    fill_data = bpy.data.lights.new(name="Preview_CoolFill", type="AREA")
    fill_data.energy = 280.0
    fill_data.size = 6.0
    fill_data.color = (0.65, 0.84, 1.0)
    fill_obj = bpy.data.objects.new("Preview_CoolFill", fill_data)
    fill_obj.location = (-5.5, 4.5, 4.2)
    link_to_collection(fill_obj, studio_col)

    # Target empty at tree mid-height
    target = bpy.data.objects.new("Preview_CamTarget", None)
    target.location = (0.0, 0.0, 3.1)
    link_to_collection(target, studio_col)

    cam_data = bpy.data.cameras.new("Preview_Camera")
    cam_data.lens = 36.0
    cam_obj = bpy.data.objects.new("Preview_Camera", cam_data)
    cam_obj.location = (6.6, -7.6, 3.65)
    link_to_collection(cam_obj, studio_col)

    track = cam_obj.constraints.new(type="TRACK_TO")
    track.target = target
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"

    fill_track = fill_obj.constraints.new(type="TRACK_TO")
    fill_track.target = target
    fill_track.track_axis = "TRACK_NEGATIVE_Z"
    fill_track.up_axis = "UP_Y"

    scene.camera = cam_obj
    return cam_obj, target


def render_views(cam_obj: bpy.types.Object, target: bpy.types.Object) -> None:
    scene = bpy.context.scene

    # Official 3/4 perspective preview render (full height framed with margin)
    cam_obj.location = (6.6, -7.6, 3.65)
    target.location = (0.0, 0.0, 3.15)
    scene.render.filepath = str(PREVIEW_OUT)
    bpy.ops.render.render(write_still=True)

    if DIAG_DIR:
        scene.render.resolution_x = 800
        scene.render.resolution_y = 800
        views = [
            ("pine_front.png", (0.0, -7.8, 3.15)),
            ("pine_side.png", (7.8, 0.0, 3.15)),
            ("pine_back_3q.png", (-5.2, 5.8, 3.8)),
        ]
        for fname, loc in views:
            cam_obj.location = loc
            scene.render.filepath = str(DIAG_DIR / fname)
            bpy.ops.render.render(write_still=True)


def export_glb(tree_objs: list[bpy.types.Object]) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for obj in tree_objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = tree_objs[0]

    bpy.ops.export_scene.gltf(
        filepath=str(GLB_OUT),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
        export_tangents=True,
        export_vertex_color="MATERIAL",
    )


def verify_glb_reimport() -> dict[str, object]:
    """Re-imports the exported GLB in an empty scene to verify meshes, bounds, materials, and textures."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(GLB_OUT))

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    total_verts = 0
    total_tris = 0
    min_y = float("inf")
    max_y = float("-inf")
    min_z = float("inf")
    max_z = float("-inf")

    for obj in meshes:
        mesh = obj.data
        mesh.calc_loop_triangles()
        total_verts += len(mesh.vertices)
        total_tris += len(mesh.loop_triangles)
        for corner in obj.bound_box:
            world_c = obj.matrix_world @ Vector(corner)
            min_y = min(min_y, world_c.y)
            max_y = max(max_y, world_c.y)
            min_z = min(min_z, world_c.z)
            max_z = max(max_z, world_c.z)

    return {
        "glb_size_bytes": GLB_OUT.stat().st_size,
        "mesh_objects": [o.name for o in meshes],
        "total_vertices": total_verts,
        "total_triangles": total_tris,
        "materials": [m.name for m in bpy.data.materials],
        "images": [img.name for img in bpy.data.images],
        "blender_z_bounds": [round(min_z, 3), round(max_z, 3)],
    }


def main() -> None:
    ensure_dirs()
    clear_scene()

    tree_col = get_or_create_collection("Environment_Tree_Pine_01")
    studio_col = get_or_create_collection("Studio_Preview")

    bark_mat = create_bark_material()
    foliage_mat = create_foliage_material()

    trunk_obj = build_trunk_mesh(bark_mat, tree_col)
    branches_obj, foliage_obj = build_branches_and_foliage(bark_mat, foliage_mat, tree_col)
    tree_objs = [trunk_obj, branches_obj, foliage_obj]

    apply_all_transforms(tree_objs)

    cam_obj, target = setup_preview_studio(studio_col)

    # Save editable Blender source file before diagnostic reimport clears scene
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))

    render_views(cam_obj, target)
    export_glb(tree_objs)

    report = verify_glb_reimport()
    print("PINE_TREE_REPORT:", report)


if __name__ == "__main__":
    main()
