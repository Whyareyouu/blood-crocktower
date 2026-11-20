import { useEffect, useRef } from 'react';
import { mountRoleAura, validAuraColor } from '../lib/role-aura';

export const useRoleAura = (auraColor: string | undefined, withoutMotion: boolean) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const color = validAuraColor(auraColor);

  useEffect(() => {
    const stage = stageRef.current;
    const card = cardRef.current;
    const canvas = canvasRef.current;
    if (!stage || !card || !canvas || !color) return;
    const sparkColor = getComputedStyle(stage).getPropertyValue('--parchment').trim();
    return mountRoleAura(canvas, stage, card, color, sparkColor, withoutMotion);
  }, [color, withoutMotion]);

  return { stageRef, cardRef, canvasRef, hasAura: !!color };
};
