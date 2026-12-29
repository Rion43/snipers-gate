import React, { forwardRef, useMemo } from 'react';
import { Effect } from 'postprocessing';
import { Uniform, Vector2 } from 'three';

const motionBlurFragment = /* glsl */ `
  uniform vec2 uVelocity;
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    float speed = length(uVelocity);
    if (speed < 0.0004) {
      outputColor = inputColor;
      return;
    }
    vec2 dir = clamp(uVelocity, vec2(-0.022), vec2(0.022));
    vec4 acc = inputColor * 0.28;
    acc += texture2D(inputBuffer, clamp(uv - dir * 0.35, 0.001, 0.999)) * 0.22;
    acc += texture2D(inputBuffer, clamp(uv + dir * 0.35, 0.001, 0.999)) * 0.22;
    acc += texture2D(inputBuffer, clamp(uv - dir * 0.75, 0.001, 0.999)) * 0.14;
    acc += texture2D(inputBuffer, clamp(uv + dir * 0.75, 0.001, 0.999)) * 0.14;
    outputColor = acc;
  }
`;

export const motionBlurVelocity = new Vector2(0, 0);

class VelocityMotionBlurEffectImpl extends Effect {
  constructor() {
    super('VelocityMotionBlurEffect', motionBlurFragment, {
      uniforms: new Map<string, Uniform<Vector2>>([['uVelocity', new Uniform(motionBlurVelocity)]]),
    });
  }
}

export const VelocityMotionBlur = forwardRef<Effect>((_, ref) => {
  const effect = useMemo(() => new VelocityMotionBlurEffectImpl(), []);
  return React.createElement('primitive', { ref, object: effect, dispose: null });
});
