import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Fixed Header */}
      <div className="fixed top-0 left-0 right-0 z-50">
        <Header />
      </div>
      
      <div className="flex flex-1 pt-24">
        {/* Fixed Sidebar */}
        <div className="fixed left-0 top-24 bottom-0 w-64 z-40">
          <Sidebar />
        </div>
        
        {/* Scrollable Main Content */}
        <main className="flex-1 ml-64 px-8 pt-8 pb-8 overflow-y-auto bg-white min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
