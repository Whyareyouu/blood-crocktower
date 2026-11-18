import styles from './style.module.css';
import { Title } from '@shared/ui';
import { Form } from '@shared/ui';
import { useRoleCatalog } from '@entities/role';
import type { TravellerApplication } from '@shared/api';
import { Button, Input, Select } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { Send } from '../../model/types';

export const TravellerAdmission = ({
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
    const data = new FormData(event.currentTarget);
    send({
      kind: 'admit_traveler',
      playerId: request.user.id,
      role: String(data.get('role')),
      yes: data.get('evil') === 'on',
    });
  };

  return (
    <Form onSubmit={handleAdmitTraveler}>
      <Title as="h4" variant="subtitle">
        {request.user.login}
      </Title>
      <label className={styles.elementlabel}>
        Публичная роль
        <Select name="role" disabled={disabled} required>
          {travelerRoles.map((r) => (
            <option value={r.id} key={r.id}>
              {r.nameRu}
            </option>
          ))}
        </Select>
      </label>
      <label className={[styles.elementlabel, styles['check']].filter(Boolean).join(' ')}>
        <Input type="checkbox" name="evil" disabled={disabled} />
        Злая сторона (секретно)
      </label>
      <Button disabled={disabled}>Принять {request.user.login}</Button>
    </Form>
  );
};
