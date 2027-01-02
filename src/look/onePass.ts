import Phaser from 'phaser';
import { lookKey } from './files';

/**
 * Большие слои меню за один проход. Слои света, положенные друг на друга, видеокарта закрашивает по очереди, каждый на весь экран. Здесь она берёт точку каждого слоя, складывает их
 * и пишет на экран один раз: картинка та же, работы втрое меньше.
 */
const HEAD = `
precision highp float;
uniform sampler2D uMainSampler;
uniform sampler2D uLayer1;
uniform sampler2D uLayer2;
varying vec2 outTexCoord;
`;

/** Небо и поверх него два слоя лучей, которые вращаются навстречу друг другу. */
const SKY = `
uniform vec2 uSun;
uniform vec2 uSpan;
uniform vec2 uTurn1;
uniform vec2 uTurn2;
uniform vec2 uPower;
vec2 turned (vec2 p, vec2 turn)
{
    return vec2(p.x * turn.x + p.y * turn.y, p.y * turn.x - p.x * turn.y) + 0.5;
}
void main ()
{
    vec2 p = (outTexCoord - uSun) * uSpan;
    vec3 rays = texture2D(uLayer1, turned(p, uTurn1)).rgb * uPower.x + texture2D(uLayer2, turned(p, uTurn2)).rgb * uPower.y;
    gl_FragColor = vec4(texture2D(uMainSampler, outTexCoord).rgb + rays * step(dot(p, p), 0.25), 1.0);
}
`;

/**
 * Исполинская бактерия: тело, отсвет по краю и свет прожилок. Картинка живая: жгуты и ворс колышутся тем сильнее, чем дальше от середины, тело дышит, по прожилкам бегут волны света.
 * Один рисунок вместо сотни кадров: памяти не прибавляется, движение не повторяется.
 */
const TITAN = `
uniform float uTime;
uniform float uSway;
uniform float uBody;
uniform vec2 uPower;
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
    float run = pow(0.5 + 0.5 * sin(r * 34.0 - t * 2.3 + sin(a * 3.0 + t * 0.6) * 0.9), 3.0);
    float beat = 0.396 + 0.154 * sin(t * 1.15);
    vec4 body = texture2D(uMainSampler, uv);
    vec3 light = texture2D(uLayer1, uv).rgb * uPower.x + texture2D(uLayer2, uv).rgb * uPower.y * (beat + run * 1.15);
    gl_FragColor = vec4(body.rgb + light, body.a);
}
`;

const SHADERS = { sky: SKY, titan: TITAN };
/** Числа для видеокарты: одно или пара. Объект меняют каждый кадр, видеокарта берёт его при рисовании. */
export type PassValues = Record<string, number | [number, number]>;

class OnePass extends Phaser.Renderer.WebGL.Pipelines.SinglePipeline {
  layers: string[] = [];
  values: PassValues = {};

  constructor(game: Phaser.Game, name: string, shader: string) {
    super({ game, name, fragShader: `#define SHADER_NAME ${name}\n${HEAD}${shader}` });
  }

  onBeforeFlush(): void {
    this.layers.forEach((layer, i) => {
      const texture = this.game.textures.get(lookKey(layer)).source[0].glTexture;
      if (texture) this.bindTexture(texture, i + 1);
      this.set1i(`uLayer${i + 1}`, i + 1);
    });
    this.gl.activeTexture(this.gl.TEXTURE0);
    for (const [name, value] of Object.entries(this.values)) {
      if (typeof value === 'number') this.set1f(name, value);
      else this.set2f(name, value[0], value[1]);
    }
  }
}

/** Рисовать картинки `images` вместе со слоями света `layers` за один проход. Без WebGL (холст) — `false`: слои кладёт тот, кто вызвал. */
export function onePass(images: Phaser.GameObjects.Image[], kind: keyof typeof SHADERS, layers: string[], values: PassValues): boolean {
  const { game } = images[0].scene;
  const { renderer } = game;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return false;
  const name = `pvb-${kind}`;
  if (!renderer.pipelines.has(name)) renderer.pipelines.add(name, new OnePass(game, name, SHADERS[kind]));
  const pass = renderer.pipelines.get(name) as OnePass;
  pass.layers = layers;
  pass.values = values;
  for (const image of images) image.setPipeline(name);
  return true;
}
