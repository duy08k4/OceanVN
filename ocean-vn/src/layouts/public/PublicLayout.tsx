import React from "react";
import PublicHeader from "./components/PublicHeader";
import PublicFooter from "./components/PublicFooter";
import PublicRouteTransition from "./components/PublicRouteTransition";

const PublicLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">
        <PublicRouteTransition>{children}</PublicRouteTransition>
      </main>
      <PublicFooter />
    </div>
  );
};

export default PublicLayout;
