import type { Session } from "@/shared/api";
import { APIError } from "@/shared/api";
import { useCallback, useEffect, useRef, useState } from "react";
import { authenticateAccount, logoutAccount, restoreSession } from "../api/auth";
export function useAccount() {
    const [session, setSession] = useState<Session | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [register, setRegister] = useState(false);
    const [error, setError] = useState("");
    const heading = useRef<HTMLHeadingElement>(null);
    const expire = useCallback(() => { setSession(null); setError("Сессия завершена. Войдите снова."); }, []);
    useEffect(() => {
        const controller = new AbortController();
        async function restore() {
            try {
                setSession(await restoreSession(controller.signal));
            }
            catch (err) {
                if (!controller.signal.aborted)
                    setError(err instanceof Error ? err.message : "Ошибка соединения.");
            }
            finally {
                if (!controller.signal.aborted)
                    setLoading(false);
            }
        }
        void restore();
        return () => controller.abort();
    }, []);
    async function authenticate(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        setBusy(true);
        setError("");
        try {
            const result = await authenticateAccount(register, data);
            form.reset();
            setSession(result);
            requestAnimationFrame(() => heading.current?.focus());
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Ошибка соединения.");
        }
        finally {
            setBusy(false);
        }
    }
    async function logout() {
        if (!session)
            return;
        setBusy(true);
        setError("");
        try {
            await logoutAccount();
            setSession(null);
            requestAnimationFrame(() => heading.current?.focus());
        }
        catch (err) {
            if (err instanceof APIError && err.status === 401) {
                setSession(null);
            }
            else {
                setError(err instanceof Error ? err.message : "Ошибка соединения.");
            }
        }
        finally {
            setBusy(false);
        }
    }
    function handleLoginMode() { setRegister(false); setError(""); }
    function handleRegistrationMode() { setRegister(true); setError(""); }
    return { loading, busy, heading, session, logout, register, handleLoginMode, handleRegistrationMode, authenticate, error, expire };
}
