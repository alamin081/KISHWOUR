import { ExternalLink, MessageSquareQuote } from "lucide-react";
import Link from "next/link";

import { EnterpriseBrandLockup } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/site";
import { getSiteSettings } from "@/features/settings/queries";
import { cn } from "@/lib/utils";

import { AnnouncementBar } from "./announcement-bar";
import { DesktopNav } from "./desktop-nav";
import { HeaderSearch } from "./header-search";
import { MobileNav } from "./mobile-nav";
import { type NavCategory } from "./types";

type SiteHeaderProps = {
  categories: NavCategory[];
  /** Override for previews; defaults to the saved Alibaba store URL (hidden when not set). */
  alibabaStoreUrl?: string;
  showAnnouncement?: boolean;
  /** Sticky positioning; disable when embedding the header in a preview. */
  sticky?: boolean;
};

/**
 * Site header. Layout: Kishwour Enterprise oval logo lockup (left) · navigation with
 * Products mega menu (centre, ≥1024px) · Search, Request a Quote, Alibaba Store (right).
 * Below 1024px navigation moves into a slide-in mobile menu.
 */
export async function SiteHeader({
  categories,
  alibabaStoreUrl: alibabaOverride,
  showAnnouncement = true,
  sticky = true,
}: SiteHeaderProps) {
  const settings = await getSiteSettings();
  const alibabaStoreUrl = alibabaOverride ?? settings.alibaba.storeUrl;
  const announcement = settings.brand.announcementMessage;
  return (
    <>
      {showAnnouncement && announcement ? (
        <AnnouncementBar message={announcement} />
      ) : null}
      <header
        className={cn(
          "z-40 border-b border-gold/30 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/90",
          sticky && "sticky top-0",
        )}
      >
        <div className="container-page flex h-[4.5rem] items-center justify-between gap-3 lg:h-[5.25rem] lg:gap-6">
          <div className="flex shrink-0 items-center">
            <EnterpriseBrandLockup
              logoSize={44}
              priority
              asHomeLink
              compact
              className="sm:hidden"
            />
            <EnterpriseBrandLockup
              logoSize={54}
              priority
              asHomeLink
              className="hidden sm:inline-flex"
            />
          </div>

          <div className="hidden flex-1 justify-center lg:flex">
            <DesktopNav categories={categories} />
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <HeaderSearch />
            <Button
              asChild
              size="sm"
              className="hidden h-10 rounded-lg bg-forest px-4 text-sm font-medium text-warm-white shadow-xs transition-colors hover:bg-forest-deep sm:inline-flex"
            >
              <Link href={routes.requestQuote}>
                <MessageSquareQuote className="size-4" aria-hidden /> Request a Quote
              </Link>
            </Button>
            {alibabaStoreUrl ? (
              <Button
                asChild
                size="sm"
                variant="secondary"
                className="hidden h-10 rounded-lg xl:inline-flex"
              >
                <a href={alibabaStoreUrl} target="_blank" rel="noopener noreferrer">
                  Alibaba Store <ExternalLink aria-hidden />
                </a>
              </Button>
            ) : null}
            <div className="lg:hidden">
              <MobileNav
                categories={categories}
                alibabaStoreUrl={alibabaStoreUrl}
                tagline={settings.brand.tagline}
              />
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
