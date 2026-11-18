import { Title } from '@shared/ui';
import { Form } from '@shared/ui';
import type { GameCommand, GameGrimoire, GameView } from '@shared/api';
import { Button, Text } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { registration } from '../../lib/helpers';
import { Send } from '../../model/types';
import { RegistrationFields } from '../registration-fields';

export const RegistrationForm = ({
  view,
  grimoire,
  disabled,
  send,
  kind,
  title,
}: {
  view: GameView;
  grimoire: GameGrimoire;
  disabled: boolean;
  send: Send;
  kind: GameCommand['kind'];
  title: string;
}) => {
  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    send({ kind, registration: registration(new FormData(e.currentTarget)) });
  };

  return (
    <Form onSubmit={handleSubmit}>
      <Title as="h4" variant="subtitle">
        {title}
      </Title>
      <Text>
        {view.players.find((p) => p.id === view.pending?.playerId)?.name} →{' '}
        {view.players.find((p) => p.id === view.pending?.targetId)?.name}.
      </Text>
      <RegistrationFields grimoire={grimoire} />
      <Button disabled={disabled}>{title}</Button>
    </Form>
  );
};
