import type { AuthMode } from '../../model/use-account';
import { Form, Button, Input, Text, Field, FieldLabel, FieldDescription } from '@shared/ui';
import { useClientState } from '@shared/model';
import { Eye, EyeOff } from 'lucide-react';
import type { FormEvent } from 'react';

export const AuthenticationForm = ({
  authenticate,
  busy,
  mode,
}: {
  authenticate: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  busy: boolean;
  mode: AuthMode;
}) => {
  const [visible, setVisible] = useClientState(false);

  const handleTogglePassword = () => setVisible((value) => !value);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    const repeat = form.elements.namedItem('repeat') as HTMLInputElement | null;
    const password = form.elements.namedItem('password') as HTMLInputElement;
    if (repeat && repeat.value !== password.value) {
      event.preventDefault();
      repeat.setCustomValidity('Пароли не совпадают. Повторите пароль.');
      repeat.reportValidity();
      repeat.focus();
      return;
    }
    await authenticate(event);
  };

  const handleRepeatChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    event.target.setCustomValidity('');
  };

  return (
    <Form method="post" onSubmit={handleSubmit} className="grid gap-5">
      <Field>
        <FieldLabel htmlFor="login">Логин</FieldLabel>
        <Input
          id="login"
          name="login"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={3}
          maxLength={32}
          pattern="[A-Za-z0-9_\-]+"
          aria-describedby="login-help"
          disabled={busy}
        />
        <FieldDescription id="login-help">
          3–32 латинских символа, цифры, _ или -. Регистр не учитывается.
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="password">Пароль</FieldLabel>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={visible ? 'text' : 'password'}
            className="pe-14"
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            required
            minLength={12}
            maxLength={128}
            aria-describedby="password-help"
            disabled={busy}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute end-0 top-0"
            aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
            aria-pressed={visible}
            onClick={handleTogglePassword}
          >
            {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        </div>
        <FieldDescription id="password-help">
          От 12 до 128 символов. Можно вставить пароль из менеджера паролей.
        </FieldDescription>
      </Field>
      {mode === 'register' && (
        <Field>
          <FieldLabel htmlFor="repeat">Повторите пароль</FieldLabel>
          <Input
            id="repeat"
            name="repeat"
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
            disabled={busy}
            onChange={handleRepeatChange}
          />
        </Field>
      )}
      <Button type="submit" variant="default" loading={busy} className="w-full">
        {busy ? 'Подождите…' : mode === 'register' ? 'Создать аккаунт' : 'Войти'}
      </Button>
      <Text className="m-0 text-sm text-muted-foreground">
        {mode === 'register'
          ? 'Сохраните логин и пароль: они понадобятся для входа с другого устройства.'
          : 'Вернитесь в город — ваша история продолжается.'}
      </Text>
    </Form>
  );
};
