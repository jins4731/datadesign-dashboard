import { Form, Link, redirect, useActionData, useNavigation } from 'react-router';
import type { Route } from './+types/signup';
import { createSupabaseServerClient } from '~/server/supabase.server';
import { Button } from '~/common/components/ui/button';
import { Input } from '~/common/components/ui/input';
import { Label } from '~/common/components/ui/label';
import { BrandMark } from '~/features/marketing/components/brand';

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase } = createSupabaseServerClient(request);
  const { data: { user } } = await supabase.auth.getUser();
  if (user) throw redirect('/app');
  return null;
}

export async function action({ request }: Route.ActionArgs) {
  const { supabase, responseHeaders } = createSupabaseServerClient(request);
  const formData = await request.formData();

  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const confirm = formData.get('confirm') as string;

  if (password !== confirm) {
    return { error: '비밀번호가 일치하지 않습니다.' };
  }

  if (password.length < 6) {
    return { error: '비밀번호는 6자 이상이어야 합니다.' };
  }

  const { error } = await supabase.auth.signUp({ email, password });

  if (error) {
    return { error: error.message };
  }

  return redirect('/auth/login?signup=success', { headers: responseHeaders });
}

export default function Signup() {
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === 'submitting';

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-gray-50 to-gray-100 dark:from-gray-950 dark:to-gray-900 px-4">
      <div className="w-full max-w-sm space-y-6">

        {/* Brand */}
        <div className="flex flex-col items-center gap-3">
          <Link to="/" className="flex flex-col items-center gap-3" aria-label="Sheetboard 소개 페이지로">
            <BrandMark className="h-12 w-12" />
            <h1 className="text-lg font-bold tracking-tight">Sheetboard</h1>
          </Link>
        </div>

        {/* Card */}
        <div className="rounded-2xl border bg-white dark:bg-gray-900 shadow-sm p-6 space-y-5">
          <div className="space-y-0.5">
            <h2 className="text-base font-semibold">회원가입</h2>
            <p className="text-xs text-muted-foreground">새 계정을 만드세요</p>
          </div>

          <Form method="post" className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs">이메일</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="name@example.com"
                required
                autoComplete="email"
                className="h-9 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs">비밀번호</Label>
              <Input
                id="password"
                name="password"
                type="password"
                placeholder="6자 이상"
                required
                autoComplete="new-password"
                className="h-9 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm" className="text-xs">비밀번호 확인</Label>
              <Input
                id="confirm"
                name="confirm"
                type="password"
                placeholder="••••••••"
                required
                autoComplete="new-password"
                className="h-9 text-sm"
              />
            </div>

            {actionData?.error && (
              <p className="text-xs text-destructive">{actionData.error}</p>
            )}

            <Button type="submit" className="w-full h-9" disabled={isSubmitting}>
              {isSubmitting ? '가입 중...' : '회원가입'}
            </Button>

            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              회원가입 시{' '}
              <Link to="/terms" target="_blank" className="font-medium text-foreground underline">이용약관</Link>과{' '}
              <Link to="/privacy" target="_blank" className="font-medium text-foreground underline">개인정보처리방침</Link>에
              동의하는 것으로 봅니다. 만 14세 미만은 가입할 수 없습니다.
            </p>
          </Form>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          이미 계정이 있으신가요?{' '}
          <Link to="/auth/login" className="font-medium text-primary hover:underline">
            로그인
          </Link>
        </p>
      </div>
    </div>
  );
}
