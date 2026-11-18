import type { Session } from "@/shared/api";
import { Button, Heading2, Text } from "@/shared/ui";
import type { FormEvent, RefObject } from "react";
import { AuthenticationForm } from "./authentication-form";
export function AccountPanel({ loading, busy, heading, session, logout, register, handleLoginMode, handleRegistrationMode, authenticate, error }: {
    loading: boolean;
    busy: boolean;
    heading: RefObject<HTMLHeadingElement | null>;
    session: Session | null;
    logout: () => Promise<void>;
    register: boolean;
    handleLoginMode: () => void;
    handleRegistrationMode: () => void;
    authenticate: (event: FormEvent<HTMLFormElement>) => Promise<void>;
    error: string;
}) {
    return (<section aria-labelledby="account-title" aria-busy={loading || busy}>
      <Heading2 id="account-title" ref={heading} tabIndex={-1}>{session ? `Вы вошли как ${session.user.login}` : "Ваш аккаунт"}</Heading2>
      {loading ? <Text role="status">Восстанавливаем сессию…</Text> : session ? <>
        <Text>Аккаунт доступен на любом устройстве по вашему логину и паролю.</Text>
        <Button type="button" disabled={busy} onClick={logout}>{busy ? "Выходим…" : "Выйти из аккаунта"}</Button>
      </> : <>
        <div className="account-modes" aria-label="Действие с аккаунтом">
          <Button type="button" aria-pressed={!register} disabled={busy} onClick={handleLoginMode}>Вход</Button>
          <Button type="button" aria-pressed={register} disabled={busy} onClick={handleRegistrationMode}>Регистрация</Button>
        </div>
        <AuthenticationForm authenticate={authenticate} busy={busy} register={register}/>
      </>}
      {error && <Text role="alert" className="error">{error}</Text>}
    </section>);
}
