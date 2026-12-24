import Phaser from 'phaser';

/**
 * «Живая» картинка: готовый рисунок шевелится в видеокарте. Жгуты и ворс колышутся тем сильнее, чем дальше от середины, тело дышит; у слоя света ещё и бегут волны яркости от середины к концам.
 * Один рисунок вместо сотни кадров: памяти не прибавляется, движение не повторяется.
 */
const FRAG = `
#define SHADER_NAME PVB_LIVE_FS
precision highp float;
uniform sampler2D uMainSampler;
uniform float uTime;
uniform float uSway;
uniform float uPulse;
uniform float uBody;
varying vec2 outTexCoord;
varying float outTintEffect;
varying vec4 outTint;
void main ()
{
    vec2 p = outTexCoord - 0.5;
    float r = length(p);
    float a = atan(p.y, p.x);
    vec2 n = p / max(r, 0.0001);
    vec2 s = vec2(-n.y, n.x);
    float t = uTime;
    float far = smoothstep(uBody * 0.95, 0.5, r);
    float wave = sin(a * 3.0 + t * 0.90 - r * 17.0) * 0.55 + sin(a * 5.0 - t * 1.25 + r * 11.0) * 0.30 + sin(a * 2.0 + t * 0.47) * 0.35;
    float hair = smoothstep(uBody * 0.75, uBody * 1.1, r) * (1.0 - smoothstep(uBody * 1.25, uBody * 1.7, r));
    float shift = wave * far * 0.052 + sin(a * 19.0 + t * 1.9) * hair * 0.0024 + sin(a * 31.0 - t * 2.7) * hair * 0.0012;
    float breath = (1.0 - far) * 0.010 * sin(t * 1.15 - r * 13.0) + far * 0.010 * sin(t * 0.8 + a * 2.0);
    vec2 uv = 0.5 + p * (1.0 + breath * uSway) + s * shift * uSway;
    vec4 texture = texture2D(uMainSampler, uv);
    float run = pow(0.5 + 0.5 * sin(r * 34.0 - t * 2.3 + sin(a * 3.0 + t * 0.6) * 0.9), 3.0);
    float beat = 0.72 + 0.28 * sin(t * 1.15);
    float power = mix(1.0, beat * 0.55 + run * 1.15, uPulse);
    gl_FragColor = texture * vec4(outTint.bgr * outTint.a, outTint.a) * vec4(vec3(power), 1.0);
}
`;

export interface LiveSpec {
  /** Размах движения: 0 — стоит, 1 — обычный. */
  sway: number;
  /** Бегущие волны яркости: 0 — нет, 1 — да (для слоя света). */
  pulse: number;
  /** Радиус тела в долях ширины картинки: внутри него рисунок почти не сдвигается. */
  body: number;
}

const NAME = 'pvb-live';

class LivePipeline extends Phaser.Renderer.WebGL.Pipelines.SinglePipeline {
  private shown = '';

  constructor(game: Phaser.Game) {
    super({ game, name: NAME, fragShader: FRAG });
  }

  onPreRender(): void {
    this.shown = '';
  }

  onBind(target?: Phaser.GameObjects.GameObject): void {
    super.onBind(target);
    const spec = target?.getData('live') as LiveSpec | undefined;
    if (!spec) return;
    const time = this.game.loop.time / 1000;
    const key = `${time}|${spec.sway}|${spec.pulse}|${spec.body}`;
    if (key === this.shown) return;
    this.shown = key;
    this.flush();
    this.set1f('uTime', time);
    this.set1f('uSway', spec.sway);
    this.set1f('uPulse', spec.pulse);
    this.set1f('uBody', spec.body);
  }
}

/** Оживить картинку. Без WebGL (холст) картинка просто стоит. */
export function live(image: Phaser.GameObjects.Image, spec: LiveSpec): Phaser.GameObjects.Image {
  const renderer = image.scene.game.renderer;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return image;
  if (!renderer.pipelines.has(NAME)) renderer.pipelines.add(NAME, new LivePipeline(image.scene.game));
  image.setData('live', spec);
  image.setPipeline(NAME);
  return image;
}
