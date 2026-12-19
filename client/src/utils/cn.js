import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
export function cn(...inputs) { return twMerge(clsx(inputs)) }
export const formatHours = (h) => `${Math.floor(h)}h ${Math.round((h % 1) * 60)}m`
