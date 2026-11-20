import { useRef } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { useClientState } from '@shared/model';
import type { UserProfile, ProfileUpdate } from '@shared/api';
import { useProfile } from './use-profile';
import { prepareAvatar } from '../lib/prepare-avatar';

export const useProfileEditor = (profile: UserProfile) => {
  const [open, setOpen] = useClientState(false);
  const [success, setSuccess] = useClientState('');
  const [error, setError] = useClientState('');
  const [avatar, setAvatar] = useClientState<{ url: string; data: string } | null>(null);
  const [preparing, setPreparing] = useClientState(false);
  const photoEpoch = useRef(0);
  const methods = useForm<ProfileUpdate>({
    defaultValues: {
      displayName: profile.displayName,
      description: profile.description,
      characterGender: profile.characterGender,
    },
    shouldUseNativeValidation: true,
  });
  const { save, saving } = useProfile(profile.user.id);

  const handleOpen = (value: boolean) => {
    if (saving) return;
    photoEpoch.current++;
    setPreparing(false);
    setError('');
    setSuccess('');
    setAvatar(null);
    methods.reset({
      displayName: profile.displayName,
      description: profile.description,
      characterGender: profile.characterGender,
    });
    setOpen(value);
  };

  const handleCancel = () => handleOpen(false);

  const handleRemovePhoto = () => {
    photoEpoch.current++;
    setPreparing(false);
    setAvatar({ url: '', data: '' });
  };

  const handlePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const epoch = ++photoEpoch.current;
    setError('');
    setPreparing(true);
    try {
      const prepared = await prepareAvatar(file);
      if (photoEpoch.current === epoch) setAvatar(prepared);
    } catch (cause) {
      if (photoEpoch.current === epoch)
        setError(
          cause instanceof Error
            ? cause.message
            : 'Не удалось прочитать фото. Выберите другой файл.',
        );
    } finally {
      if (photoEpoch.current === epoch) setPreparing(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || preparing) return;
    setError('');
    const update = { ...methods.getValues() };
    update.displayName = update.displayName.trim();
    if (update.displayName.length < 2) {
      methods.setError(
        'displayName',
        { type: 'validate', message: 'Введите имя от 2 до 32 символов.' },
        { shouldFocus: true },
      );
      return;
    }
    if (avatar) update.avatar = avatar.data;
    try {
      await save(update);
      setOpen(false);
      setSuccess('Профиль сохранён.');
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Не удалось сохранить профиль. Повторите запрос.',
      );
    }
  };

  const photo = avatar?.url ?? profile.avatarUrl;

  return {
    open,
    error,
    success,
    preparing,
    methods,
    saving,
    handleOpen,
    handleCancel,
    handleRemovePhoto,
    handlePhoto,
    handleSubmit,
    photo,
  };
};
