import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { CookieSettings } from '@/features/analytics/client/CookieSettings';
import { LANGS, isLang, type Lang } from '@/i18n/config';
import { brand } from '@/theme/brand';

const OWNER = 'EASY BEANS COFFEE SL (NIF B27576347), C. Pizarro 8, 29670 San Pedro de Alcántara, Málaga';
const CONTACT = 'easybeanscafe@gmail.com';

const content: Record<Lang, { title: string; description: string; updated: string; sections: { h: string; p: string[] }[] }> = {
  en: {
    title: 'Cookies',
    description: 'The cookies easybeanscoffee.com uses, and how to change your answer.',
    updated: 'Last updated 30 December 2026',
    sections: [
      { h: 'Who we are', p: [`This website belongs to ${OWNER}. Questions: ${CONTACT}.`] },
      {
        h: 'What the site needs to work',
        p: ['Your basket, your language, staying signed in to your account and your answer about cookies are kept in your browser. These don’t need permission, and aren’t used for anything else.'],
      },
      {
        h: 'Google Analytics, only if you say yes',
        p: [
          'It tells us how many people visit, which link brought them, which pages and products they look at, what they press, how long they stay and whether they order. We use it to make the website better.',
          'It stores two cookies, _ga and _ga_ followed by a code, for up to two years. We don’t send your name, email, phone number or order link, and advertising features are off.',
          'Google Ireland Limited processes this for us, and it may be handled outside the EU under safeguards the EU has approved. The legal basis is your consent (GDPR art. 6.1.a).',
        ],
      },
      {
        h: 'Changing your mind',
        p: [
          'Use the button below at any time. Saying no removes the Google Analytics cookies.',
          `You can ask us for a copy of your data, or to correct or delete it, at ${CONTACT}. You can also complain to the Agencia Española de Protección de Datos (aepd.es).`,
        ],
      },
    ],
  },
  es: {
    title: 'Cookies',
    description: 'Las cookies que usa easybeanscoffee.com y cómo cambiar tu respuesta.',
    updated: 'Última actualización: 30 de diciembre de 2026',
    sections: [
      { h: 'Quiénes somos', p: [`Esta web es de ${OWNER}. Preguntas: ${CONTACT}.`] },
      {
        h: 'Lo que la web necesita para funcionar',
        p: ['Tu cesta, tu idioma, seguir con la sesión iniciada en tu cuenta y tu respuesta sobre las cookies se guardan en tu navegador. No necesitan permiso y no se usan para nada más.'],
      },
      {
        h: 'Google Analytics, solo si dices que sí',
        p: [
          'Nos dice cuántas personas nos visitan, qué enlace las ha traído, qué páginas y productos miran, qué pulsan, cuánto tiempo se quedan y si hacen un pedido. Lo usamos para mejorar la web.',
          'Guarda dos cookies, _ga y _ga_ seguida de un código, durante un máximo de dos años. No enviamos tu nombre, email, teléfono ni el enlace de tu pedido, y las funciones de publicidad están desactivadas.',
          'Google Ireland Limited trata estos datos por cuenta nuestra, y pueden tratarse fuera de la UE con garantías aprobadas por la UE. La base legal es tu consentimiento (art. 6.1.a del RGPD).',
        ],
      },
      {
        h: 'Cambiar de opinión',
        p: [
          'Usa el botón de abajo cuando quieras. Si dices que no, se borran las cookies de Google Analytics.',
          `Puedes pedirnos una copia de tus datos, o que los corrijamos o borremos, en ${CONTACT}. También puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).`,
        ],
      },
    ],
  },
};

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return {
    title: content[lang].title,
    description: content[lang].description,
    alternates: { canonical: `/${lang}/cookies`, languages: { es: '/es/cookies', en: '/en/cookies' } },
  };
}

/** Which cookies the site uses and why, linked from the cookie question and every page's footer. */
export default async function CookiesPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = content[lang];
  return (
    <Container maxWidth="md" sx={{ py: { xs: 5, md: 8 } }}>
      <Typography variant="h1" sx={{ fontSize: { xs: '2.25rem', md: '3rem' } }}>
        {t.title}
      </Typography>
      <Typography variant="body2" sx={{ mt: 1, color: brand.ink70 }}>
        {t.updated}
      </Typography>
      <Stack spacing={3.5} sx={{ mt: 4 }}>
        {t.sections.map((s) => (
          <section key={s.h}>
            <Typography variant="h5" component="h2" sx={{ fontWeight: 600 }}>
              {s.h}
            </Typography>
            {s.p.map((p) => (
              <Typography key={p.slice(0, 30)} sx={{ mt: 1, color: brand.ink70, lineHeight: 1.7 }}>
                {p}
              </Typography>
            ))}
          </section>
        ))}
      </Stack>
      <Box sx={{ mt: 4 }}>
        <CookieSettings />
      </Box>
    </Container>
  );
}
