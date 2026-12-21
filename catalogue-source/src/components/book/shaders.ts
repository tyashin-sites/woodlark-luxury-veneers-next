/**
 * The Light Room — one shader, used by every page in the book.
 *
 * The conceit is that this is a room with a single moving light and each page
 * is a veneer sheet held up in it. So there is exactly one light, it is a real
 * position in the scene, and everything else here exists to make a sheet
 * respond to it the way a sheet does:
 *
 *   · The turning page is genuinely bent — an arc of real curvature, not a CSS
 *     rotation. The arc preserves length (paper does not stretch) and normals
 *     come out of that geometry, so the fold catches light because it is bent,
 *     not because a gradient was painted on it.
 *   · The specular lobe is anisotropic, stretched along the grain. That is what
 *     makes veneer read as veneer rather than as paper: the sheen sits as a band
 *     running across the grain, and it travels as the light moves.
 *   · A faint relief normal is derived from the photograph's own luminance, so
 *     the figure itself takes the light. This is why holding on a page does not
 *     look like a flat photograph.
 *
 * Every sheet is fitted *inside* its page (contain, never cover); the sliver of
 * letterbox is filled with that sheet's own sampled tone. Woodlark asked for
 * each sheet shown whole, code badge included — nothing here crops.
 */

export const PAGE_VERT = /* glsl */ `
  uniform float uTurn;     // 0 = flat, 1 = fully turned
  uniform float uW;
  uniform float uH;
  uniform float uCurl;     // peak bend, radians across the full width
  uniform float uBow;      // gravity sag at the free edge
  uniform float uSide;     // +1 page lies right of the spine, -1 left

  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vBit;       // along the grain (vertical on the sheet)
  varying vec3 vWorld;

  const float PI = 3.141592653589793;

  void main() {
    float s  = position.x;                 // 0 at the spine .. uW at the free edge
    float u  = s / uW;
    float vy = position.y / (uH * 0.5);    // -1 .. 1

    vUv = vec2(u, position.y / uH + 0.5);

    float th   = uTurn * PI;
    float bend = sin(uTurn * PI);          // no curl when flat or fully turned
    float k    = (uCurl * bend) / uW;      // curvature of the arc

    float lx, lz;
    vec3  T;
    if (k < 1e-4) {
      lx = s;
      lz = 0.0;
      T  = vec3(1.0, 0.0, 0.0);
    } else {
      float ks = k * s;
      lx = sin(ks) / k;                    // arc length preserved
      lz = (1.0 - cos(ks)) / k;
      T  = vec3(cos(ks), 0.0, sin(ks));
    }

    // The sheet sags a little under its own weight, most at the free edge.
    float sag  = uBow * bend * u * u * (1.0 - vy * vy);
    float dsag = uBow * bend * u * u * (-2.0 * vy) / (uH * 0.5);
    lz += sag;

    vec3 B = normalize(vec3(0.0, 1.0, dsag));
    vec3 N = normalize(cross(T, B));

    // Rotate the whole leaf about the spine.
    float a = -th;
    float c = cos(a), sn = sin(a);
    mat3 R = mat3(c, 0.0, -sn,
                  0.0, 1.0, 0.0,
                  sn, 0.0, c);

    vec3 p = R * vec3(lx, position.y, lz);
    B = R * B;
    N = R * N;

    // Mirror onto the other side of the spine where needed.
    p.x *= uSide;  B.x *= uSide;  N.x *= uSide;

    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorld = world.xyz;
    vN   = normalize(mat3(modelMatrix) * N);
    vBit = normalize(mat3(modelMatrix) * B);

    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const PAGE_FRAG = /* glsl */ `
  uniform sampler2D uMapF;
  uniform sampler2D uMapB;
  uniform float uAspectF;      // photograph height/width, front face
  uniform float uAspectB;
  uniform vec3  uToneF;        // sampled average tone - shown until the texture lands
  uniform vec3  uToneB;
  uniform float uHasF;         // 0 while the texture is still arriving
  uniform float uHasB;
  uniform float uPageAspect;

  uniform vec3  uLight;        // the one light in the room
  uniform vec3  uLightColour;  // and its colour, which is what makes 2700K a question
  uniform vec3  uCam;
  uniform float uAmbient;
  uniform float uSpecStr;
  uniform float uAlong;        // sheen width along the grain (broad)
  uniform float uAcross;       // ... and across it (tight): this is the anisotropy
  uniform float uRelief;       // how much the photograph's own figure takes light
  uniform float uExposure;

  uniform vec2  uShadow;       // x: edge in u-space, y: strength
  uniform float uShadowDir;    // +1 shadow below the edge, -1 above
  uniform float uGutter;       // spine crease width, in u
  uniform float uTexel;        // 1 / texture width, for the relief derivative
  uniform float uFade;
  uniform float uSide;         // matches the vertex shader; see below

  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vBit;
  varying vec3 vWorld;

  float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

  // Fit the photograph inside the page. Never crops: the badge always survives.
  vec3 fit(sampler2D map, float imgA, vec3 tone, float has, vec2 uv) {
    if (has < 0.5) return tone;
    float k = min(1.0, uPageAspect / imgA);
    vec2 size = vec2(k, k * imgA / uPageAspect);
    vec2 t = (uv - 0.5) / size + 0.5;
    if (t.x < 0.0 || t.x > 1.0 || t.y < 0.0 || t.y > 1.0) return tone;
    return texture2D(map, t).rgb;
  }

  void main() {
    // A page left of the spine is the same geometry mirrored in x, and
    // mirroring reverses the triangle winding, so gl_FrontFacing alone reports
    // the wrong side there. uSide undoes that, and everything downstream keys
    // off showBack rather than off the raw winding.
    bool showBack = (uSide > 0.0) ? !gl_FrontFacing : gl_FrontFacing;
    bool front    = !showBack;

    // Mirrored on screen if the page is mirrored, or if we are behind it,
    // but not both: the two cancel out.
    bool mirrored = (uSide < 0.0) != showBack;

    vec2  uv   = mirrored ? vec2(1.0 - vUv.x, vUv.y) : vUv;
    float imgA = front ? uAspectF : uAspectB;
    vec3  tone = front ? uToneF   : uToneB;
    float has  = front ? uHasF    : uHasB;

    vec3 base = front ? fit(uMapF, imgA, tone, has, uv)
                      : fit(uMapB, imgA, tone, has, uv);

    vec3 n = normalize(vN);
    if (showBack) n = -n;

    vec3 tg = normalize(vBit);               // grain runs vertically on the sheet
    vec3 bt = normalize(cross(n, tg));

    // The figure itself is treated as a faint height field, so it takes the
    // moving light instead of sitting flat under it.
    if (uRelief > 0.001 && has > 0.5) {
      vec2 du = vec2(uTexel, 0.0);
      vec2 dv = vec2(0.0, uTexel);
      float l0 = lum(base);
      float lu = lum(front ? fit(uMapF, imgA, tone, has, uv + du)
                           : fit(uMapB, imgA, tone, has, uv + du));
      float lv = lum(front ? fit(uMapF, imgA, tone, has, uv + dv)
                           : fit(uMapB, imgA, tone, has, uv + dv));
      n  = normalize(n + (l0 - lu) * uRelief * bt + (l0 - lv) * uRelief * tg);
      bt = normalize(cross(n, tg));
    }

    vec3 L = normalize(uLight - vWorld);
    vec3 V = normalize(uCam - vWorld);

    // Half-lambert: a sheet under a soft studio light has no hard terminator.
    float ndl     = dot(n, L) * 0.5 + 0.5;
    float diffuse = uAmbient + (1.0 - uAmbient) * ndl * ndl;

    // Anisotropic sheen, stretched along the grain.
    vec3  H  = normalize(L + V);
    float hN = max(dot(H, n), 1e-4);
    float hT = dot(H, tg);
    float hB = dot(H, bt);
    float e  = -((hT * hT) / (uAlong * uAlong) + (hB * hB) / (uAcross * uAcross)) / (hN * hN);
    float spec = exp(e) * uSpecStr * max(dot(n, L), 0.0);

    vec3 col = base * diffuse * uLightColour + spec * uLightColour;

    // The turning leaf drops a shadow on the page beneath it.
    if (uShadow.y > 0.001) {
      float d = (vUv.x - uShadow.x) * uShadowDir;
      col *= 1.0 - uShadow.y * smoothstep(0.30, -0.02, d);
    }

    // The spine crease. This is most of what sells a real book.
    if (uGutter > 0.001) {
      col *= mix(0.5, 1.0, smoothstep(0.0, uGutter, vUv.x));
    }

    gl_FragColor = vec4(col * uExposure, uFade);

    // Lighting above is done in linear space, which is the only way the maths
    // is meaningful. A custom ShaderMaterial gets none of three's built-in
    // output chunks, so the encode back to sRGB has to be asked for by name --
    // without it every sheet ships about half its true luminance, with the blues
    // crushed hardest, and a veneer catalogue whose whole claim is "the swatch
    // you specify is the wall you receive" cannot afford that.
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
