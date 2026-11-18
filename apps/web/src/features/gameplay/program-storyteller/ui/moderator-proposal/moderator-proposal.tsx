import styles from './style.module.css';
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
    });
  };

  return (
    <details>
      <summary className={styles.elementsummary}>Безопасное предложение модератора</summary>
      <Text>
        Модератор не видит Гримуар и чужую переписку. Спорная поправка сохраняется до согласования.
        Голосование и применение поправок относятся к этапу 7.
      </Text>
      <Form onSubmit={handlePropose}>
        <label className={styles.elementlabel}>
          Предложение
          <Select name="proposal" disabled={disabled}>
            <option value="review">Разбор публичного события</option>
            <option value="rule_amendment">Предусмотренная поправка правила</option>
            <option value="retry">Повторная обработка шага</option>
            <option value="cancel">Отмена неразрешённой публичной заявки</option>
          </Select>
        </label>
        <label className={styles.elementlabel}>
          Описание и причина без скрытых сведений
          <Textarea name="text" required maxLength={2000} disabled={disabled} />
        </label>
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
