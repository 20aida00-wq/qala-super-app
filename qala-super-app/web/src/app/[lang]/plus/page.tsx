import { redirect } from 'next/navigation';
import { normalizeLang } from '@/lib/format';

export default async function QalaPlusRedirectPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = normalizeLang(rawLang);
  redirect(`/${lang}/profile`);
}
