'use client';

import { Button, Form, Select, Text } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { Props } from '../../model/types';
import { ModeratorControls } from '../moderator-controls';
import { ModeratorProposal } from '../moderator-proposal';
import { StatementForm } from '../statement-form';
import { CorrectionVote } from '../correction-vote';

const ProgramTools = ({ view, disabled, send, userId }: Props) => {
  const arbitration = view.arbitration;
  if (!arbitration || view.winner || view.phase === 'role_deal') return null;
  const night = ['first_night', 'night'].includes(view.phase);
  const visitors = night
    ? view.players.filter(
        (p) => p.id !== userId && p.alive && !p.exiled && p.travelerRole === 'harlot',
      )
    : [];
  const frozen =
    disabled ||
    arbitration.proposals.some((proposal) => proposal.id && proposal.status === 'pending');

  const handleCancelPending = () => {
    return send({ kind: 'cancel_pending' });
  };

  const handleVisit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    send({
      kind: 'visit_consent',
      targetId: String(data.get('visitor')),
      yes: data.get('decision') === 'yes',
    });
  };

  return (
    <section
      className={'grid min-w-0 gap-4 rounded-xl bg-card p-4 sm:p-6'}
      aria-label="Программный Рассказчик"
    >
      <Text className="m-0 font-heading text-2xl">
        {arbitration.moderator ? 'Управление партией' : 'Программный Рассказчик'}
      </Text>
      {arbitration.message && <Text role="status">{arbitration.message}</Text>}
      {arbitration.note && <Text role="status">{arbitration.note}</Text>}
      {arbitration.moderator && !view.winner && (
        <ModeratorControls
          disabled={frozen}
          arbitration={arbitration}
          send={send}
          night={night}
          view={view}
        />
      )}
      <StatementForm send={send} disabled={frozen} view={view} />
      {visitors.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-link">
            Ночной визит Куртизанки
          </summary>
          <Form onSubmit={handleVisit} className="grid gap-4">
            <label className="grid gap-2">
              Кто может прийти
              <Select name="visitor" disabled={frozen}>
                {visitors.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="grid gap-2">
              Решение
              <Select name="decision" disabled={frozen}>
                <option value="no">Отказаться</option>
                <option value="yes">Согласиться</option>
              </Select>
            </label>
            <Button disabled={frozen}>Сохранить решение</Button>
          </Form>
        </details>
      )}
      {view.pending && (
        <Button disabled={frozen} onClick={handleCancelPending}>
          Отозвать мою неразрешённую публичную заявку
        </Button>
      )}
      {arbitration.moderator && <ModeratorProposal send={send} disabled={frozen} />}
      {arbitration.proposals.length > 0 && (
        <ol aria-label="Предложения об исправлениях">
          {arbitration.proposals.map((proposal, i) => (
            <CorrectionVote
              key={proposal.id ?? i}
              proposal={proposal}
              view={view}
              userId={userId}
              send={send}
              disabled={disabled}
            />
          ))}
        </ol>
      )}
    </section>
  );
};

export default ProgramTools;
