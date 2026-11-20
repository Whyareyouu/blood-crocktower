'use client';

import {
  Button,
  Text,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@shared/ui';
import { Props } from '../../model/types';
import { ModeratorControls } from '../moderator-controls';
import { ModeratorProposal } from '../moderator-proposal';
import { NightOrders } from '../night-orders';
import { PublicReactions } from '../public-reactions';
import { StatementForm } from '../statement-form';
import { CorrectionVote } from '../correction-vote';

const ProgramTools = ({ view, disabled, send, room, userId }: Props) => {
  const arbitration = view.arbitration;
  if (!arbitration || view.winner || view.phase === 'role_deal') return null;
  const night = ['first_night', 'night'].includes(view.phase);
  const day = ['day', 'nominations', 'voting', 'execution'].includes(view.phase);
  const frozen =
    disabled ||
    arbitration.proposals.some((proposal) => proposal.id && proposal.status === 'pending');

  const handleCancelPending = () => {
    return send({ kind: 'cancel_pending' });
  };

  return (
    <section
      className={'grid min-w-0 gap-4 rounded-xl bg-card p-4 sm:p-6'}
      aria-label="Программный Рассказчик"
    >
      <Text className="m-0 font-heading text-2xl">
        {arbitration.moderator ? 'Управление партией' : 'Программный Рассказчик'}
      </Text>
      <Text className="m-0 text-sm text-muted-foreground">
        Модератор управляет ходом партии. Скрытые роли и чужие сообщения остаются закрытыми.
      </Text>
      <Text role="status">{arbitration.message}</Text>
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
      {night && !view.winner && (
        <Dialog>
          <DialogTrigger render={<Button type="button" variant="outline" />}>
            Ночная способность
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Личные ночные заявки</DialogTitle>
              <DialogDescription>
                Выбор скрыт от других игроков. Эта форма не подтверждает вашу настоящую роль.
              </DialogDescription>
            </DialogHeader>
            <NightOrders arbitration={arbitration} view={view} send={send} disabled={frozen} />
          </DialogContent>
        </Dialog>
      )}
      <StatementForm send={send} disabled={frozen} day={day} view={view} />
      {day && !view.winner && <PublicReactions send={send} view={view} disabled={frozen} />}
      {view.pending && (
        <Button disabled={frozen} onClick={handleCancelPending}>
          Отозвать мою неразрешённую публичную заявку
        </Button>
      )}
      {arbitration.moderator && <ModeratorProposal send={send} disabled={frozen} room={room} />}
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
