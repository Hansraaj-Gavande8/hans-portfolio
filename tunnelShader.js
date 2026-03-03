// tunnelShader.js — Custom GLSL shaders for the mouth/tunnel zoom effect

export const vertexShader = /* glsl */`
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const fragmentShader = /* glsl */`
  uniform sampler2D uTexture;
  uniform vec2 uResolution;       // canvas pixel dimensions
  uniform vec2 uImageResolution;  // texture natural dimensions
  uniform float uProgress;        // 0..1 scroll progress
  uniform float uZoom;            // 1.0 at start, grows as user zooms in
  uniform vec2 uFocalPoint;       // normalized focal center (face)

  varying vec2 vUv;

  // ─── Cover-fit UV (object-fit: cover semantics) ──────────────────────────────
  vec2 coverUv(vec2 uv, vec2 resolution, vec2 imageResolution) {
    float resAspect   = resolution.x / resolution.y;
    float imageAspect = imageResolution.x / imageResolution.y;

    vec2 scale;
    if (resAspect > imageAspect) {
      // canvas wider than image → fit width
      scale = vec2(1.0, imageAspect / resAspect);
    } else {
      // canvas taller than image → fit height
      scale = vec2(resAspect / imageAspect, 1.0);
    }

    // centre the image
    return (uv - 0.5) / scale + 0.5;
  }

  // ─── Barrel / lens-zoom distortion ───────────────────────────────────────────
  vec2 tunnelDistort(vec2 uv, vec2 focal, float amount) {
    vec2 offset = uv - focal;

    // Radial distance from focal point
    float r    = length(offset);
    float rSq  = r * r;

    // Progressive barrel / pincushion (positive amount → zoom into center)
    float distort = 1.0 - amount * rSq * 2.5;
    distort = max(distort, 0.05);           // clamp so we don't flip

    return focal + offset / distort;
  }

  void main() {
    vec2 uv = vUv;

    // 1. Apply cover-fit so the image always fills the canvas
    vec2 covered = coverUv(uv, uResolution, uImageResolution);

    // 2. Lens/tunnel distortion keyed on scroll progress
    float distortAmount = uProgress * 0.55;          // max distortion at 100% scroll
    vec2 distorted = tunnelDistort(covered, uFocalPoint, distortAmount);

    // 3. Additional linear zoom toward focal point (punch-in)
    float zoomFactor = 1.0 + uProgress * 0.35;       // up to 1.35× scale
    vec2 zoomed = uFocalPoint + (distorted - uFocalPoint) / zoomFactor;

    // 4. Vignette — darkens corners, deepens cinematic look
    vec2 vigUv  = uv * 2.0 - 1.0;
    float vign  = 1.0 - dot(vigUv * 0.6, vigUv * 0.6);
    vign = clamp(vign, 0.0, 1.0);
    vign = pow(vign, 0.7);

    // 5. Sample texture
    vec4 color = texture2D(uTexture, zoomed);

    // 6. Apply a subtle desaturation as the tunnel progresses (for drama)
    float luma = dot(color.rgb, vec3(0.299, 0.587, 0.114));
    float desat = 0.0 + uProgress * 0.15;
    color.rgb = mix(color.rgb, vec3(luma), desat);

    // 7. Composite vignette
    color.rgb *= vign;

    gl_FragColor = color;
  }
`;
