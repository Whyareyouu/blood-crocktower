'use client';

import { useEffect, useRef } from 'react';
import { alignmentName, useRoleCatalog } from '@entities/role';
import type { GameResult as Result, GamePublicPlayer } from '@shared/api';
import { Text, Title } from '@shared/ui';
import styles from './style.module.css';

export const GameResult = ({
  result,
  winner,
  players,
  day,
}: {
  result: Result;
  winner: string;
  players: GamePublicPlayer[];
  day: number;
}) => {
  const { roleName } = useRoleCatalog();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <section className={styles.root} aria-labelledby="result-title">
      <Text className={styles.eyebrow}>Последний удар часов</Text>
      <Title as="h3" variant="section" id="result-title" tabIndex={-1} ref={heading}>
        Итог партии · победило {winner === 'good' ? 'добро' : 'зло'}
      </Title>
      {result.reason && (
        <Text className="font-semibold">
          День {day}. {result.reason}
        </Text>
      )}
      <Text>
        Раскрыт окончательный состав, включая смены ролей и сторон. Личные беседы остаются доступны
        только их участникам.
      </Text>
      <ul className={styles.roles} aria-label="Окончательный состав ролей">
        {result.players.map((entry) => {
          const player = players.find((p) => p.id === entry.id);

          return (
            <li key={entry.id}>
              <strong>{player ? `${player.seat + 1}. ${player.name}` : 'Участник'}</strong>
              <span>
                {roleName(entry.role)} · {alignmentName(entry.alignment)}
              </span>
              {entry.role !== entry.shownRole && (
                <span className={styles.shown}>Показанная роль: {roleName(entry.shownRole)}</span>
              )}
              {player?.exiled && <span className={styles.shown}>Изгнан</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
