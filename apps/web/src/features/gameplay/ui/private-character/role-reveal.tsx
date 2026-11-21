import { LockKeyhole, TowerControl } from 'lucide-react';
import { useEffect } from 'react';
import { alignmentName, teams, useRoleCatalog } from '@entities/role';
import type { GameSelf } from '@shared/api';
import { Badge, Text, Title } from '@shared/ui';
import { useRoleAura } from '../../model/use-role-aura';
import medallions from './medallions.png';
import styles from './role-reveal.module.css';

export const RoleReveal = ({
  self,
  entering = false,
  withoutMotion = false,
  focusOnMount = true,
  compact = false,
  onRevealEnd,
}: {
  self: GameSelf;
  entering?: boolean;
  withoutMotion?: boolean;
  focusOnMount?: boolean;
  compact?: boolean;
  onRevealEnd?: () => void;
}) => {
  const { roleDescription, roleName, allRoles } = useRoleCatalog();
  const { stageRef, cardRef, canvasRef, hasAura } = useRoleAura(self.auraColor, withoutMotion);

  useEffect(() => {
    if (focusOnMount) cardRef.current?.focus({ preventScroll: true });
  }, [cardRef, focusOnMount]);

  const role = allRoles.find((item) => item.id === self.role);
  const team = role && teams[role.team];
  const artwork = self.role === 'imp' || self.role === 'ravenkeeper';

  return (
    <div
      ref={stageRef}
      className={styles.stage}
      data-entering={entering}
      data-still={withoutMotion}
      data-compact={compact}
      onAnimationEnd={onRevealEnd}
    >
      {hasAura && <canvas ref={canvasRef} className={styles.aura} aria-hidden="true" />}
      <article ref={cardRef} className={styles.card} aria-label="Личная карта" tabIndex={-1}>
        <div
          className={styles.seal}
          data-artwork={artwork ? self.role : undefined}
          style={artwork ? { backgroundImage: `url(${medallions.src})` } : undefined}
          aria-hidden="true"
        >
          {!artwork && <TowerControl strokeWidth={1.5} />}
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {team && (
            <Badge variant="outline" className={styles.badge} data-team={role?.team}>
              {team}
            </Badge>
          )}
          <Badge variant="outline" className={styles.badge} data-alignment={self.alignment}>
            {alignmentName(self.alignment)}
          </Badge>
        </div>
        <Title
          as="h3"
          className="my-3 font-heading text-[length:var(--text-role-title)] text-balance"
        >
          {roleName(self.role)}
        </Title>
        <Text className="m-0 text-(--paper-ink)">{roleDescription(self.role)}</Text>
        <Text className="mt-6 mb-0 text-sm text-(--paper-muted)">
          <LockKeyhole className="me-2 inline-block size-4 align-middle" aria-hidden="true" />
          Роль скрыта от других игроков
        </Text>
      </article>
    </div>
  );
};
