'use client';

import { useEffect, useState, Suspense } from 'react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { isAxiosError } from 'axios';
import { FiCheckCircle, FiLock, FiPhone, FiUser } from 'react-icons/fi';

import { Button } from '@/components/ui/button';
import CustomInput from '@/components/ui/InputGroup';
import { toaster } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';
import { authService } from '@/services/auth.service';
import { staffInvites, type StaffInviteDetails } from '@/services/workspace.service';
import { useAuthStore } from '@/store/auth.store';

const apiMessage = (error: unknown, fallback: string) => {
    const data = isAxiosError(error) ? error.response?.data : undefined;
    const fields: { messages?: string[] }[] | undefined = Array.isArray(data?.errors) ? data.errors : undefined;
    if (fields?.length) return fields.flatMap((field) => field.messages ?? []).join(' ') || fallback;
    const message = data?.message;
    return Array.isArray(message) ? message.join(' ') : typeof message === 'string' ? message : fallback;
};

const primary = 'w-full h-[56px] rounded-lg bg-[#E59622] text-lg font-bold hover:bg-[#d48a1f] transition-colors text-white';

function StaffInviteContent() {
    const router = useRouter();
    const token = useSearchParams().get('token') ?? '';
    const { user, isAuthenticated, login, logout } = useAuthStore();
    const [invite, setInvite] = useState<StaffInviteDetails>();
    const [loadError, setLoadError] = useState(token ? '' : 'This invite link is missing its token.');
    const [attempt, setAttempt] = useState(0);
    const [busy, setBusy] = useState(false);
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');

    useEffect(() => {
        if (!token) return;
        let active = true;
        staffInvites
            .get(token)
            .then((details) => active && setInvite(details))
            .catch((error) => {
                if (!active) return;
                const notFound = isAxiosError(error) && error.response?.status === 404;
                setLoadError(notFound ? 'This invite link is invalid.' : apiMessage(error, 'This invite link is invalid or has expired.'));
            });
        return () => {
            active = false;
        };
    }, [token, attempt]);

    const returnTo = `/auth/staff-invite?token=${encodeURIComponent(token)}`;
    const loginUrl = invite ? `/auth/login?email=${encodeURIComponent(invite.email)}&redirect=${encodeURIComponent(returnTo)}` : '/auth/login';
    const signedInAsInvitee = isAuthenticated && !!user && !!invite && user.email.toLowerCase() === invite.email.toLowerCase();
    const rules = {
        length: password.length >= 8,
        lower: /[a-z]/.test(password),
        upper: /[A-Z]/.test(password),
        number: /\d/.test(password),
        special: /[^A-Za-z0-9]/.test(password),
    };
    const strong = Object.values(rules).every(Boolean);

    const accept = async () => {
        setBusy(true);
        try {
            await staffInvites.accept(token);
            toaster.create({ title: 'Invite accepted', type: 'success' });
            router.push('/dashboard');
        } catch (error) {
            if (isAxiosError(error) && error.response?.status === 401) {
                router.push(loginUrl);
                return;
            }
            toaster.create({ title: 'Could not accept invite', description: apiMessage(error, 'Try again.'), type: 'error' });
            setBusy(false);
        }
    };

    const switchAccount = async () => {
        setBusy(true);
        await authService.logout().catch(() => undefined);
        logout();
        router.push(loginUrl);
    };

    const createAccount = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (password !== confirm) {
            toaster.create({ title: 'Passwords do not match', type: 'error' });
            return;
        }
        setBusy(true);
        try {
            const data = await staffInvites.acceptNew(token, {
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                password,
                phone: phone.trim() || undefined,
            });
            if (!data.accessToken || !data.user) throw new Error('Missing session');
            login(data.user, data.accessToken, data.refreshToken || '');
            toaster.create({ title: 'Account created', type: 'success' });
            router.push('/dashboard');
        } catch (error) {
            const status = isAxiosError(error) ? error.response?.status : undefined;
            if (status === 409 && /email/i.test(apiMessage(error, ''))) {
                toaster.create({ title: 'An account already exists for this email', description: 'Sign in to accept the invite.', type: 'warning' });
                setAttempt((n) => n + 1);
            } else if (status === 410) {
                setLoadError(apiMessage(error, 'This invite is no longer valid.'));
            } else {
                toaster.create({ title: 'Could not create account', description: apiMessage(error, 'Try again.'), type: 'error' });
            }
            setBusy(false);
        }
    };

    return (
        <div className="relative min-h-screen w-full overflow-hidden flex items-center justify-center bg-[#D4A373]">
            <div className="absolute inset-0 z-0">
                <Image src="/auth-bg.jpg" alt="" fill className="object-cover blur-xl" priority />
                <div className="absolute inset-0 bg-black/5" />
            </div>
            <div className="relative z-10 w-full px-4 flex items-center justify-center min-h-screen py-12">
                <div className="bg-white rounded-lg shadow-2xl p-8 md:p-12 w-full max-w-lg">
                    {loadError ? (
                        <div className="text-center">
                            <h1 className="text-3xl font-bold text-gray-900 mb-3">Invite unavailable</h1>
                            <p className="text-gray-500 mb-8" role="alert">{loadError}</p>
                            {/already been used/i.test(loadError) ? (
                                <Button size="lg" className={primary} onClick={() => router.push(isAuthenticated ? '/dashboard' : '/auth/login')}>
                                    {isAuthenticated ? 'Open staff workspace' : 'Sign in'}
                                </Button>
                            ) : (
                                <>
                                    <p className="text-sm text-gray-500 mb-6">Ask the business owner to send a new invite.</p>
                                    <Button size="lg" className={primary} onClick={() => router.push('/')}>Back to iBookam</Button>
                                </>
                            )}
                        </div>
                    ) : !invite ? (
                        <p className="text-center text-gray-500" role="status">Loading invite…</p>
                    ) : (
                        <>
                            <div className="text-center mb-8">
                                <p className="text-[11px] font-bold uppercase tracking-[1px] text-[#895208] mb-2">Staff invite</p>
                                <h1 className="text-3xl font-bold text-gray-900 mb-2">Join {invite.businessName}</h1>
                                <p className="text-sm text-gray-500">
                                    You were invited as <b>{invite.staffName}</b> using <b>{invite.email}</b>. The link expires on{' '}
                                    {new Date(invite.expiresAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}.
                                </p>
                            </div>

                            {signedInAsInvitee ? (
                                <Button size="lg" className={primary} disabled={busy} onClick={() => void accept()}>
                                    {busy ? 'Accepting…' : 'Accept invite'}
                                </Button>
                            ) : isAuthenticated && user && invite.accountExists ? (
                                <div className="text-center">
                                    <p className="text-sm text-gray-500 mb-6">
                                        You&apos;re signed in as {user.email}. Sign in as {invite.email} to accept this invite.
                                    </p>
                                    <Button size="lg" className={primary} disabled={busy} onClick={() => void switchAccount()}>
                                        Switch account
                                    </Button>
                                </div>
                            ) : invite.accountExists ? (
                                <div className="text-center">
                                    <p className="text-sm text-gray-500 mb-6">An iBookam account already uses this email. Sign in to accept.</p>
                                    <Button size="lg" className={primary} onClick={() => router.push(loginUrl)}>
                                        Sign in to accept
                                    </Button>
                                </div>
                            ) : (
                                <form className="flex flex-col gap-5" onSubmit={(e) => void createAccount(e)}>
                                    <div className="grid gap-5 sm:grid-cols-2">
                                        <CustomInput label="First name" leftIcon={FiUser} value={firstName} onChange={(e) => setFirstName(e.target.value)} required maxLength={100} />
                                        <CustomInput label="Last name" leftIcon={FiUser} value={lastName} onChange={(e) => setLastName(e.target.value)} required maxLength={100} />
                                    </div>
                                    <CustomInput label="Phone (optional)" type="tel" leftIcon={FiPhone} placeholder="+2348012345678" value={phone} onChange={(e) => setPhone(e.target.value)} pattern="^\+?[0-9]{10,15}$" />
                                    <CustomInput label="Password" type="password" leftIcon={FiLock} value={password} onChange={(e) => setPassword(e.target.value)} required />
                                    <div className="flex items-start gap-2">
                                        <FiCheckCircle className={cn('h-4 w-4 mt-0.5 shrink-0', strong ? 'text-green-500' : 'text-gray-300')} />
                                        <p className="text-xs text-gray-500 leading-tight">At least 8 characters with upper and lower case letters, a number and a special character</p>
                                    </div>
                                    <CustomInput label="Confirm password" type="password" leftIcon={FiLock} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
                                    <Button size="lg" className={cn(primary, 'mt-2')} disabled={busy || !strong || !firstName.trim() || !lastName.trim()}>
                                        {busy ? 'Creating account…' : 'Create account and join'}
                                    </Button>
                                </form>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function StaffInvitePage() {
    return (
        <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading...</div>}>
            <StaffInviteContent />
        </Suspense>
    );
}
