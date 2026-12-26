import { redirect } from 'next/navigation';

export default async function QalaPlusAliasPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  redirect(`/${lang === 'kz' ? 'kz' : 'ru'}/plus`);
}
