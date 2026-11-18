import styles from './style.module.css';
import { Form } from '@shared/ui';
import { useRoleCatalog } from '@entities/role';
import type { TravellerApplication } from '@shared/api';
import { Button, Select, Text } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { Send } from '../../model/types';

export const ModeratorAdmission = ({
  request,
  send,
  disabled,
}: {
  request: TravellerApplication;
  send: Send;
  disabled: boolean;
}) => {
  const { travelerRoles } = useRoleCatalog();

  const handleAdmitTraveler = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    send({
      kind: 'admit_traveler',
      playerId: request.user.id,
      role: String(new FormData(event.currentTarget).get('role')),
    });
  };

  return (
    <Form onSubmit={handleAdmitTraveler}>
      <label className={styles.elementlabel}>
        Публичная роль для {request.user.login}
        <Select name="role" disabled={disabled}>
          {travelerRoles.map((r) => (
            <option value={r.id} key={r.id}>
              {r.nameRu}
            </option>
          ))}
        </Select>
      </label>
      <Text>Сторону случайно назначит сервер. Модератор не узнает её.</Text>
      <Button disabled={disabled}>Принять Странника</Button>
    </Form>
  );
};
