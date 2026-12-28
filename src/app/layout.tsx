import type { Metadata } from 'next';
import { Aref_Ruqaa, Fira_Sans } from 'next/font/google';
import './globals.css';

// the map labels read these two variables as well, see src/game/map-labels.ts
const names = Aref_Ruqaa({ weight: ['400', '700'], subsets: ['latin', 'latin-ext'], variable: '--font-names' });
const text = Fira_Sans({ weight: ['400', '500', '600'], subsets: ['latin', 'latin-ext'], variable: '--font-interface' });

export const metadata: Metadata = {
	title: 'Sultan Chronicles',
	description: 'A grand strategy game of eight Sultans, in the browser.',
};

export default function RootLayout({
	children,
}: {
    children: React.ReactNode;
}) {
	return (
		<html lang="en" className={`${names.variable} ${text.variable}`}>
			<body>{children}</body>
		</html>
	);
}
