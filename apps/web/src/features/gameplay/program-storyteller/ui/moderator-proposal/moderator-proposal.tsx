import { Form } from '@shared/ui';
import type { RoomView } from '@shared/api';
import { Button, Select, Text, Textarea } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { Send } from '../../model/types';
import { ModeratorAdmission } from '../moderator-admission';

export const ModeratorProposal = ({
  send,
  disabled,
  room,
}: {
  send: Send;
  disabled: boolean;
  room: RoomView;
}) => {
  const handlePropose = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    send({
      kind: 'propose',
      ability: String(data.get('proposal')),
      text: String(data.get('text')),
      reason: String(data.get('reason')),
    });
  };

  return (
    <details>
      <summary className={'min-h-11 cursor-pointer py-2 text-link'}>
        Безопасное предложение модератора
      </summary>
      <Text>
        Предложение публикуется до применения. На голосование отводится 60 секунд; создатель не
        голосует. Для принятия достаточно половины допущенных участников с округлением вверх.
      </Text>
      <Form onSubmit={handlePropose}>
        <label className={'my-4 grid min-w-0 gap-2'}>
          Предложение
          <Select name="proposal" disabled={disabled}>
            <option value="review">Разбор публичного события</option>
            <option value="rule_amendment">Публичное уточнение правила в журнале</option>
            <option value="retry">Повторная обработка шага</option>
            <option value="cancel">Отмена неразрешённой публичной заявки</option>
          </Select>
        </label>
        <label className={'my-4 grid min-w-0 gap-2'}>
          Описание исправления без скрытых сведений
          <Textarea name="text" required maxLength={2000} disabled={disabled} />
        </label>
        <label className={'my-4 grid min-w-0 gap-2'}>
          Причина без скрытых сведений
          <Textarea name="reason" required maxLength={2000} disabled={disabled} />
        </label>
        <Text>
          Разбор и уточнение добавляют публичную запись. Повтор касается только незавершённого шага,
          отмена — текущей неразрешённой заявки. Выданная информация сохраняется.
        </Text>
        <Button disabled={disabled}>Опубликовать предложение</Button>
      </Form>
      {room.travellerRequests.map((request) => (
        <ModeratorAdmission
          key={request.user.id}
          request={request}
          send={send}
          disabled={disabled}
        />
      ))}
    </details>
  );
};
