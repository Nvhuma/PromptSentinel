import { ReactNode } from "react";
import Sidebar from "./sidebar";
import Header from "./header";

interface MainLayoutProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
}

export default function MainLayout({ children, title, subtitle }: MainLayoutProps) {
  return (
    <div className="min-h-screen flex bg-muted/20" data-testid="main-layout">
      <Sidebar />
      <main className="flex-1 overflow-hidden">
        <Header title={title} subtitle={subtitle} />
        <div className="p-6 overflow-y-auto h-[calc(100vh-80px)]">
          {children}
        </div>
      </main>
    </div>
  );
}
