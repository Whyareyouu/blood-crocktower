import type { AuthMode } from '../../model/use-account';
import styles from './style.module.css';
import { Form } from '@shared/ui';
import { Button, Input, Text } from '@shared/ui';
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
  return (
    <Form method="post" onSubmit={authenticate}>
      <label className={styles.elementlabel} htmlFor="login">
        Логин
      </label>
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
      <Text id="login-help" className={styles['field-help']}>
        3–32 латинских символа, цифры, _ или -. Регистр не учитывается.
      </Text>
      <label className={styles.elementlabel} htmlFor="password">
        Пароль
      </label>
      <Input
        id="password"
        name="password"
        type="password"
        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
        required
        minLength={12}
        maxLength={128}
        aria-describedby="password-help"
        disabled={busy}
      />
      <Text id="password-help" className={styles['field-help']}>
        От 12 до 128 символов. Можно вставить пароль из менеджера паролей.
      </Text>
      <Button type="submit" disabled={busy}>
        {busy ? 'Подождите…' : mode === 'register' ? 'Создать аккаунт' : 'Войти'}
      </Button>
    </Form>
  );
};
