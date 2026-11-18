import styles from './style.module.css';
import type { Participant } from '@shared/api';
import { Button, Select } from '@shared/ui';
import type { ChangeEvent } from 'react';
import { useLobbyContext } from '../../model/context';

export const ParticipantRow = ({ p }: { p: Participant }) => {
  const { session, room, waiting, manager, blocked, action, change, roomId, privateChat } =
    useLobbyContext();

  if (!room) return null;

  const handleSeatChange = (e: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    return void action(async () => {
      await change(`/rooms/${roomId}/members/${p.user.id}/seat`, 'PUT', {
        seat: Number(e.target.value),
      });
    });
  };

  const handlePrivateChat = () => {
    return void privateChat(p.user.id);
  };

  const handleRemoveParticipant = () => {
    return void action(async () => {
      await change(`/rooms/${roomId}/members/${p.user.id}`, 'DELETE');
    });
  };

  const handleAssignStoryteller = () => {
    return void action(async () => {
      await change(`/rooms/${roomId}/storyteller`, 'PUT', { participantId: p.user.id });
    });
  };

  return (
    <li>
      <div>
        <strong>{p.user.login}</strong>
        {p.user.id === session.user.id && ' · вы'}
        <span className={styles['participant-status']}>
          {room.storytellerId === p.user.id
            ? 'Рассказчик'
            : p.seat === undefined
              ? 'Место не выбрано'
              : `Место ${p.seat + 1}`}{' '}
          · {p.connected ? 'на связи' : 'не в сети'} · {p.ready ? 'готов' : 'не готов'}
        </span>
      </div>
      <div className={styles['toolbar']}>
        {waiting &&
          room.storytellerId !== p.user.id &&
          (manager || p.user.id === session.user.id) && (
            <label
              className={[styles.elementlabel, styles['seat-label']].filter(Boolean).join(' ')}
            >
              Место для {p.user.login}
              <Select
                aria-label={`Место для ${p.user.login}`}
                value={p.seat ?? ''}
                disabled={blocked}
                onChange={handleSeatChange}
              >
                <option value="" disabled>
                  Выберите место
                </option>
                {Array.from({ length: room.room.capacity }, (_, i) => (
                  <option
                    key={i}
                    value={i}
                    disabled={room.participants.some(
                      (other) => other.seat === i && other.user.id !== p.user.id,
                    )}
                  >
                    {i + 1}
                  </option>
                ))}
              </Select>
            </label>
          )}
        {p.user.id !== session.user.id && (
          <Button disabled={blocked} onClick={handlePrivateChat}>
            Личная беседа
          </Button>
        )}
        {manager && waiting && p.user.id !== session.user.id && (
          <Button disabled={blocked} onClick={handleRemoveParticipant}>
            Исключить {p.user.login}
          </Button>
        )}
        {manager &&
          waiting &&
          room.room.mode === 'human_storyteller' &&
          room.storytellerId !== p.user.id && (
            <Button disabled={blocked} onClick={handleAssignStoryteller}>
              Назначить Рассказчиком
            </Button>
          )}
      </div>
    </li>
  );
};
