// @ts-check
/**
 * What a rival does while it is locked with its foe (`src/combat/ai-locked.js`): pushing in a beam struggle, wrestling in a
 * clinch, or waiting out a grab. It moves nowhere by itself then, so none of the usual footwork in `ai.js` applies.
 */

/**
 * @param {import('./ai.js').KaijuRivalAI} ai
 * @param {import('./fighter.js').TitanFighter} self
 * @param {import('./fighter.js').TitanFighter} foe
 * @param {import('./clash.js').CombatResolver} resolver
 * @param {number} dt
 * @param {import('./difficulty.js').Difficulty} lv
 * @returns {{ wishX: number, wishZ: number, targetYaw: null, charge: boolean } | null} null when it is free to move
 */
export function thinkWhileLocked(ai, self, foe, resolver, dt, lv) {
  if (resolver.beamClashActive && (self === resolver.beamClashA || self === resolver.beamClashB)) {
    ai.thinkTimer -= dt;
    if (ai.thinkTimer <= 0) {
      ai.thinkTimer = 0.21 + ai.rnd() * 0.08;
      resolver.pushBeamClash(self.slot, 0.068 * lv.mash);
    }
    return { wishX: 0, wishZ: 0, targetYaw: null, charge: false };
  }

  if (resolver.clinchActive && self.phase === 'clinch') {
    const partner = self.clinchPartner || foe;
    ai.clinchWait += dt * lv.tempo;
    const counterWave = Math.max(-0.2, Math.sin(ai.clinchWait * 5.2));
    const fwdX = Math.sin(self.yaw);
    const fwdZ = Math.cos(self.yaw);
    const latX = Math.cos(self.yaw) * ai.strafeSign;
    const latZ = -Math.sin(self.yaw) * ai.strafeSign;
    let wX = fwdX * (0.55 * counterWave) + latX * 0.58;
    let wZ = fwdZ * (0.55 * counterWave) + latZ * 0.58;
    const lm = resolver.grapple.targetLandmark;
    if (lm && counterWave > 0.25) {
      const bdx = lm.x - partner.x;
      const bdz = lm.z - partner.z;
      const bd = Math.hypot(bdx, bdz) || 1;
      wX = (bdx / bd) * 0.72 + latX * 0.28;
      wZ = (bdz / bd) * 0.72 + latZ * 0.28;
    }

    const selfDom = self === resolver.grapple.initiator ? resolver.clinchLeverage : -resolver.clinchLeverage;
    const pummelP = 1 - Math.pow(1 - 0.042, Math.max(0.01, dt * 60));
    if (ai.clinchWait > 0.52 && ai.clinchWait < 1.55 && resolver.grapple.pummelTimer <= 0 && ai.rnd() < pummelP) {
      resolver.pummelClinch(self);
    }
    const commitThreshold = lm && selfDom > 0.15 ? 1.45 : 2.15;
    if (ai.clinchWait >= commitThreshold) {
      ai.clinchWait = 0;
      const r = ai.rnd();
      const choice =
        selfDom < -0.28
          ? 'shove'
          : lm || r < 0.38
            ? 'throw'
            : r < 0.72
              ? 'slam'
              : r < 0.9
                ? 'maul'
                : 'shove';
      resolver.resolveClinchAction(self, choice);
    }
    return { wishX: wX, wishZ: wZ, targetYaw: null, charge: false };
  }
  if (self.phase === 'grapple') {
    return { wishX: 0, wishZ: 0, targetYaw: null, charge: false };
  }
  return null;
}
