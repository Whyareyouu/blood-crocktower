import styles from './style.module.css';
import type { GameArbitration, GameView } from '@shared/api';
import { Button } from '@shared/ui';
import { Send } from '../../model/types';

export const ModeratorControls = ({
  disabled,
  arbitration,
  send,
  night,
  view,
}: {
  disabled: boolean;
  arbitration: GameArbitration;
  send: Send;
  night: boolean;
  view: GameView;
}) => {
  const handleAdvance = () => {
    return send({ kind: 'advance' });
  };

  const handlePause = () => {
    return send({ kind: 'pause' });
  };

  const handleResume = () => {
    return send({ kind: 'resume' });
  };

  const handleRetryStep = () => {
    return send({ kind: 'retry_step' });
  };

  return (
    <div className={styles['toolbar']}>
      <Button disabled={disabled || arbitration.paused} onClick={handleAdvance}>
        {night
          ? 'Завершить общий ночной шаг'
          : view.ballot
            ? 'Подсчитать следующий голос'
            : view.pending
              ? 'Разрешить публичную заявку'
              : view.phase === 'day'
                ? 'Открыть номинации'
                : view.phase === 'nominations'
                  ? 'Завершить номинации и провести казнь'
                  : 'Продолжить партию'}
      </Button>
      <Button disabled={disabled || arbitration.paused} onClick={handlePause}>
        Техническая пауза
      </Button>
      <Button disabled={disabled || !arbitration.paused} onClick={handleResume}>
        Завершить техническую паузу
      </Button>
      <Button disabled={disabled || !arbitration.paused} onClick={handleRetryStep}>
        Повторить незавершённый шаг после уточнения
      </Button>
    </div>
  );
};
