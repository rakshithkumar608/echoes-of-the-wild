import {
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  ImageProcessingConfiguration,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  RenderTargetTexture,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Vector3,
  VertexBuffer,
} from "@babylonjs/core";
import type { AtmosphereConfig } from "./worldConfig";

export interface AtmosphereRig {
  readonly skyDome: Mesh;
  readonly hemiLight: HemisphericLight;
  readonly sunLight: DirectionalLight;
  readonly shadowGenerator: ShadowGenerator;
  readonly echoSpores: ParticleSystem;
  readonly setEchoSporesEnabled: (enabled: boolean) => void;
  readonly dispose: () => void;
}

function clamp01(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Sets up Verdant Reach's atmospheric sky dome, fog, directional/ambient lighting,
 * static shadow map, and ACES color grading.
 */
export function createAtmosphere(
  scene: Scene,
  config: AtmosphereConfig
): AtmosphereRig {
  scene.clearColor = config.clearColor;

  // Exponential distance fog calibrated so the distant Resonance Tower remains readable
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogColor = config.fogColor;
  scene.fogDensity = config.fogDensity;

  // Subtle ACES tone mapping for cohesive semi-realistic lighting
  const img = scene.imageProcessingConfiguration;
  img.toneMappingEnabled = true;
  img.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  img.exposure = 1.04;
  img.contrast = 1.06;

  // Sky dome with smooth vertex-colored horizon-to-zenith gradient + subtle warm sun glow
  const skyDome = MeshBuilder.CreateSphere(
    "verdantSkyDome",
    {
      diameter: 420,
      segments: 24,
      sideOrientation: Mesh.BACKSIDE,
    },
    scene
  );

  const skyPositions = skyDome.getVerticesData(VertexBuffer.PositionKind);
  if (!skyPositions) {
    throw new Error("Failed to read sky dome vertex positions.");
  }

  const sunOriginDir = config.sunDirection.scale(-1).normalize();
  const skyVertexCount = skyPositions.length / 3;
  const skyColors = new Float32Array(skyVertexCount * 4);

  for (let i = 0; i < skyVertexCount; i++) {
    const vx = skyPositions[i * 3];
    const vy = skyPositions[i * 3 + 1];
    const vz = skyPositions[i * 3 + 2];
    const invLen = 1 / (Math.hypot(vx, vy, vz) || 1);
    const nx = vx * invLen;
    const ny = vy * invLen;
    const nz = vz * invLen;

    const elevation = clamp01(ny);
    const lowerMix = clamp01(elevation / 0.35);
    const upperMix = clamp01((elevation - 0.35) / 0.65);

    let r = lerp(config.skyHorizonColor.r, config.skyMidColor.r, lowerMix);
    let g = lerp(config.skyHorizonColor.g, config.skyMidColor.g, lowerMix);
    let b = lerp(config.skyHorizonColor.b, config.skyMidColor.b, lowerMix);

    r = lerp(r, config.skyZenithColor.r, upperMix);
    g = lerp(g, config.skyZenithColor.g, upperMix);
    b = lerp(b, config.skyZenithColor.b, upperMix);

    // Subtle warm atmospheric scatter around the sun direction
    const sunDot = clamp01(
      nx * sunOriginDir.x + ny * sunOriginDir.y + nz * sunOriginDir.z
    );
    const sunGlow = Math.pow(sunDot, 10) * 0.28;

    skyColors[i * 4] = clamp01(r + sunGlow * 1.0);
    skyColors[i * 4 + 1] = clamp01(g + sunGlow * 0.85);
    skyColors[i * 4 + 2] = clamp01(b + sunGlow * 0.55);
    skyColors[i * 4 + 3] = 1.0;
  }

  skyDome.setVerticesData(VertexBuffer.ColorKind, skyColors, false);

  const skyMat = new StandardMaterial("verdantSkyMat", scene);
  skyMat.disableLighting = true;
  skyMat.emissiveColor = Color3.White();
  skyMat.fogEnabled = false;
  skyMat.backFaceCulling = false;

  skyDome.material = skyMat;
  skyDome.infiniteDistance = true;
  skyDome.isPickable = false;
  skyDome.applyFog = false;

  // Cool-warm natural ambient illumination
  const hemiLight = new HemisphericLight(
    "verdantHemiLight",
    new Vector3(0, 1, 0),
    scene
  );
  hemiLight.diffuse = config.hemiSkyColor;
  hemiLight.groundColor = config.hemiGroundColor;
  hemiLight.intensity = config.hemiIntensity;

  // Soft warm afternoon sunlight
  const sunLight = new DirectionalLight(
    "verdantSunLight",
    config.sunDirection,
    scene
  );
  sunLight.position = sunOriginDir.scale(90);
  sunLight.diffuse = config.sunColor;
  sunLight.specular = new Color3(0.45, 0.42, 0.34);
  sunLight.intensity = config.sunIntensity;
  sunLight.shadowMinZ = 10;
  sunLight.shadowMaxZ = 195;

  // Static shadow map rendered once at scene initialization for smooth browser performance
  const shadowGenerator = new ShadowGenerator(1024, sunLight);
  shadowGenerator.usePercentageCloserFiltering = true;
  shadowGenerator.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
  shadowGenerator.bias = 0.0028;
  shadowGenerator.normalBias = 0.04;
  shadowGenerator.darkness = 0.28;

  const shadowMap = shadowGenerator.getShadowMap();
  if (shadowMap) {
    shadowMap.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  }

  // Lightweight procedural soft radial texture for drifting Echo energy spores
  const sporeTex = new DynamicTexture("echoSporeTex", 64, scene, false);
  sporeTex.hasAlpha = true;
  const ctx = sporeTex.getContext();
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0.0, "rgba(210, 252, 255, 1.0)");
  grad.addColorStop(0.35, "rgba(52, 224, 245, 0.72)");
  grad.addColorStop(1.0, "rgba(18, 130, 165, 0.0)");
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  sporeTex.update(false);

  const echoSpores = new ParticleSystem("verdantEchoSpores", 80, scene);
  echoSpores.particleTexture = sporeTex;
  echoSpores.emitter = new Vector3(1.5, 1.8, 4.0);
  echoSpores.minEmitBox = new Vector3(-13, -0.6, -10);
  echoSpores.maxEmitBox = new Vector3(13, 4.5, 16);
  echoSpores.color1 = new Color4(0.32, 0.92, 1.0, 0.75);
  echoSpores.color2 = new Color4(0.65, 0.98, 0.92, 0.55);
  echoSpores.colorDead = new Color4(0.15, 0.65, 0.85, 0.0);
  echoSpores.minSize = 0.06;
  echoSpores.maxSize = 0.16;
  echoSpores.minLifeTime = 4.5;
  echoSpores.maxLifeTime = 8.5;
  echoSpores.emitRate = 10;
  echoSpores.blendMode = ParticleSystem.BLENDMODE_ADD;
  echoSpores.direction1 = new Vector3(-0.18, 0.25, -0.15);
  echoSpores.direction2 = new Vector3(0.18, 0.55, 0.15);
  echoSpores.minEmitPower = 0.15;
  echoSpores.maxEmitPower = 0.35;
  echoSpores.updateSpeed = 0.012;
  echoSpores.start();

  const setEchoSporesEnabled = (enabled: boolean): void => {
    if (enabled) {
      if (!echoSpores.isStarted()) {
        echoSpores.start();
      }
    } else if (echoSpores.isStarted()) {
      echoSpores.stop();
      echoSpores.reset();
    }
  };

  return {
    skyDome,
    hemiLight,
    sunLight,
    shadowGenerator,
    echoSpores,
    setEchoSporesEnabled,
    dispose: () => {
      echoSpores.stop();
      echoSpores.dispose(true);
    },
  };
}
