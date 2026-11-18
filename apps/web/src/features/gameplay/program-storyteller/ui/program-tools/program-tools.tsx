'use client';

import styles from './style.module.css';

import { Button, Text } from '@shared/ui';
import { Props } from '../../model/types';
import { ModeratorControls } from '../moderator-controls';
import { ModeratorProposal } from '../moderator-proposal';
import { NightOrders } from '../night-orders';
import { PublicReactions } from '../public-reactions';
import { StatementForm } from '../statement-form';

const ProgramTools = ({ view, disabled, send, room }: Props) => {
  const arbitration = view.arbitration;
  if (!arbitration || view.winner) return null;
  const night = ['first_night', 'night'].includes(view.phase);
  const day = ['day', 'nominations', 'voting', 'execution'].includes(view.phase);

  const handleCancelPending = () => {
    return send({ kind: 'cancel_pending' });
  };

  return (
    <section className={styles.elementsection} aria-label="Программный Рассказчик">
      <Text role="status">{arbitration.message}</Text>
      {arbitration.note && <Text role="status">{arbitration.note}</Text>}
      {arbitration.moderator && !view.winner && (
        <ModeratorControls
          disabled={disabled}
          arbitration={arbitration}
          send={send}
          night={night}
          view={view}
        />
      )}
      {night && !view.winner && (
        <NightOrders arbitration={arbitration} view={view} send={send} disabled={disabled} />
      )}
      <StatementForm send={send} disabled={disabled} day={day} view={view} />
      {day && !view.winner && <PublicReactions send={send} view={view} disabled={disabled} />}
      {view.pending && (
        <Button disabled={disabled} onClick={handleCancelPending}>
          Отозвать мою неразрешённую публичную заявку
        </Button>
      )}
      {arbitration.moderator && <ModeratorProposal send={send} disabled={disabled} room={room} />}
      {arbitration.proposals.length > 0 && (
        <ol aria-label="Предложения об исправлениях">
          {arbitration.proposals.map((proposal, i) => (
            <li key={i}>{proposal.text} · ожидает согласования</li>
          ))}
        </ol>
      )}
    </section>
  );
};

export default ProgramTools;
