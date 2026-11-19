import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { ClassValue } from 'clsx';

export type StyledProps<T> = Omit<T, 'className'> & { className?: string };

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
