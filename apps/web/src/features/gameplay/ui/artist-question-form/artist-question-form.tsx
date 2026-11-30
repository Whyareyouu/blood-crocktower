import { useForm, useWatch } from 'react-hook-form';
import type { GameView, Script } from '@shared/api';
import { Button, Form, Select, Text } from '@shared/ui';
import type { SubmitEvent } from 'react';
import type { Send } from '../../model/types';
import { PlayerOptions } from '../player-options';
import { RoleOptions } from '../role-options';

export const ArtistQuestionForm = ({
  view,
  script,
  disabled,
  send,
}: {
  view: GameView;
  script: Script;
  disabled: boolean;
  send: Send;
}) => {
  const methods = useForm<{ questionId: string; targetId: string; questionRole: string }>({
    shouldUseNativeValidation: true,
    shouldUnregister: true,
    defaultValues: { questionId: '', targetId: '', questionRole: '' },
  });
  const questionId = useWatch({ control: methods.control, name: 'questionId' });

  const questions = view.self?.artistQuestions ?? [];
  const question = questions.find((option) => option.id === questionId);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    if (disabled || !question) return;
    const data = new FormData(event.currentTarget);
    send({
      kind: 'ability',
      role: 'artist',
      questionId: question.id,
      ...(question.needsPlayer && { targetId: String(data.get('targetId') ?? '') }),
      ...(question.needsRole && { questionRole: String(data.get('questionRole') ?? '') }),
    });
  };

  if (!questions.length) return <Text>Список вопросов недоступен.</Text>;

  return (
    <Form methods={methods} onSubmit={handleSubmit} className="grid min-w-0 gap-4">
      <Text className="m-0 text-sm text-muted-foreground">
        Один вопрос за партию. Ответ появится в личных сведениях.
      </Text>
      <label className="grid min-w-0 gap-2">
        Вопрос
        <Select name="questionId" required disabled={disabled}>
          <option value="" disabled>
            Выберите вопрос
          </option>
          {questions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </Select>
      </label>
      {question?.needsPlayer && (
        <label className="grid min-w-0 gap-2">
          Игрок
          <Select name="targetId" required disabled={disabled}>
            <option value="" disabled>
              Выберите игрока
            </option>
            <PlayerOptions view={view} />
          </Select>
        </label>
      )}
      {question?.needsRole && (
        <label className="grid min-w-0 gap-2">
          Роль
          <Select name="questionRole" required disabled={disabled}>
            <option value="" disabled>
              Выберите роль
            </option>
            <RoleOptions script={script} />
          </Select>
        </label>
      )}
      <Button type="submit" disabled={disabled}>
        Задать вопрос
      </Button>
    </Form>
  );
};
