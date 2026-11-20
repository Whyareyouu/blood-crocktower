import type { Participant } from '@shared/api';
import {
  Button,
  Select,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@shared/ui';
import type { ChangeEvent } from 'react';
import { useLobbyContext } from '../../model/context';

export const ParticipantRow = ({ p }: { p: Participant }) => {
  const { session, room, waiting, manager, blocked, action, change, roomId, privateChat } =
    useLobbyContext();

  const handleSeatChange = (event: ChangeEvent<HTMLSelectElement>) =>
    void action(async () => {
      await change(`/rooms/${roomId}/members/${p.user.id}/seat`, 'PUT', {
        seat: Number(event.target.value),
      });
    });

  const handlePrivateChat = () => void privateChat(p.user.id);

  const handleRemoveParticipant = () =>
    void action(async () => {
      await change(`/rooms/${roomId}/members/${p.user.id}`, 'DELETE');
    });

  const handleAssignStoryteller = () =>
    void action(async () => {
      await change(`/rooms/${roomId}/storyteller`, 'PUT', { participantId: p.user.id });
    });

  if (!room) return null;
  return (
    <li className="min-w-0 rounded-lg bg-muted p-4">
      <div>
        <strong>{p.user.login}</strong>
        {p.user.id === session.user.id && ' · вы'}
        <span className="mt-1 block text-sm text-muted-foreground">
          {room.storytellerId === p.user.id
            ? 'Рассказчик'
            : p.seat === undefined
              ? 'Место не выбрано'
              : `Место ${p.seat + 1}`}{' '}
          · {p.connected ? 'на связи' : 'не в сети'} · {p.ready ? 'готов' : 'не готов'}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        {waiting &&
          room.storytellerId !== p.user.id &&
          (manager || p.user.id === session.user.id) && (
            <label className="grid min-w-0 gap-2 text-sm">
              Место для {p.user.login}
              <Select value={p.seat ?? ''} disabled={blocked} onChange={handleSeatChange}>
                <option value="" disabled>
                  Выберите место
                </option>
                {Array.from({ length: room.room.capacity }, (_, index) => (
                  <option
                    key={index}
                    value={index}
                    disabled={room.participants.some(
                      (other) => other.seat === index && other.user.id !== p.user.id,
                    )}
                  >
                    {index + 1}
                  </option>
                ))}
              </Select>
            </label>
          )}
        {p.user.id !== session.user.id && (
          <Button type="button" variant="outline" disabled={blocked} onClick={handlePrivateChat}>
            Личная беседа
          </Button>
        )}
        {manager && waiting && p.user.id !== session.user.id && (
          <Dialog>
            <DialogTrigger render={<Button type="button" variant="ghost" disabled={blocked} />}>
              Исключить {p.user.login}
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Исключить {p.user.login}?</DialogTitle>
                <DialogDescription>
                  Участник покинет лобби. Готовность остальных игроков сбросится.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button type="button" variant="outline" />}>
                  Оставить
                </DialogClose>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={blocked}
                  onClick={handleRemoveParticipant}
                >
                  Исключить участника
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
        {manager &&
          waiting &&
          room.room.mode === 'human_storyteller' &&
          room.storytellerId !== p.user.id && (
            <Button
              type="button"
              variant="outline"
              disabled={blocked}
              onClick={handleAssignStoryteller}
            >
              Назначить Рассказчиком
            </Button>
          )}
      </div>
    </li>
  );
};
