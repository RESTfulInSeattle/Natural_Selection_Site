import { Ubuntu, Ubuntu_Mono } from "next/font/google";
import "./globals.css";
import Navigation from "../components/Navigation";
import { ThemeProvider } from "../components/ThemeProvider";
import { AudioProvider } from "@/context/AudioContext";

const ubuntu = Ubuntu({
  weight: ["300", "400", "500", "700"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-ubuntu",
  display: "swap",
});

const ubuntuMono = Ubuntu_Mono({
  weight: ["400", "700"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-ubuntu-mono",
  display: "swap",
});

export const metadata = {
  title: "Natural Selection - Professional DJ & Audio Services",
  description: "Professional DJ services, audio mastering, and music production by Dave Clayton. 20+ years experience for weddings, corporate events, and entertainment.",
  icons: {
    icon: [
      {
        url: "/favicon-light.png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/favicon-dark.png",
        media: "(prefers-color-scheme: dark)",
      },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem('ns-theme');var d=window.matchMedia('(prefers-color-scheme: dark)').matches;if(s==='dark'||(!s&&d)){document.documentElement.classList.add('dark');document.documentElement.classList.remove('light');}else{document.documentElement.classList.remove('dark');document.documentElement.classList.add('light');}}catch(e){}})();`,
          }}
        />
      </head>
      <body
        className={`${ubuntu.variable} ${ubuntuMono.variable} font-sans antialiased`}
      >
        <ThemeProvider>
          <AudioProvider>
            <Navigation />
            {children}
          </AudioProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
