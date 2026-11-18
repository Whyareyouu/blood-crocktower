import styles from './style.module.css';
import { alignmentName, useRoleCatalog } from '@entities/role';
import type { GamePlayer } from '@shared/api';

export const GrimoirePlayers = ({ players }: { players: GamePlayer[] }) => {
  const { roleName } = useRoleCatalog();

  return (
    <div
      className={styles['table-scroll']}
      tabIndex={0}
      role="region"
      aria-label="Прокручиваемая таблица Гримуара"
    >
      <table className={styles['grimoire-table']}>
        <caption>Настоящие роли и эффекты</caption>
        <thead>
          <tr>
            <th scope="col">Игрок</th>
            <th scope="col">Настоящая роль</th>
            <th scope="col">Показанная роль</th>
            <th scope="col">Состояние</th>
          </tr>
        </thead>
        <tbody>
          {players.map((p) => (
            <tr key={p.id}>
              <th scope="row">
                {p.seat + 1}. {p.name}
              </th>
              <td>
                {roleName(p.role)}
                <br />
                {alignmentName(p.alignment)}
              </td>
              <td>{roleName(p.shownRole)}</td>
              <td>
                {p.alive ? 'Жив' : 'Мёртв'} · публично {p.publicAlive ? 'жив' : 'мёртв'}
                {p.role === 'drunk' && ' · пьян'}
                {p.poisoned && ' · отравлен'}
                {p.protected && ' · защищён'}
                {p.masterId &&
                  ` · хозяин: ${players.find((master) => master.id === p.masterId)?.name}`}
                {!p.ghostVote && ' · голос потрачен'}
                {p.virginUsed && ' · способность Девственницы использована'}
                {p.slayerUsed && ' · выстрел использован'}
                {p.exiled && ' · изгнан'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
