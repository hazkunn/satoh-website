import Link from "next/link";
import Image from "next/image";

type Crumb = { href?: string; label: string };

type Props = {
  title: string;
  lead?: React.ReactNode;
  /** Trail after ホーム. The last crumb is the current page. */
  crumbs: Crumb[];
  image?: { src: string; alt: string; position?: string };
  children?: React.ReactNode;
};

/** Shared inner-page header: a photo band (or flat 藍) with the breadcrumb
    sitting on it, so every page opens the same way as the home hero. */
export default function PageHeader({ title, lead, crumbs, image, children }: Props) {
  const trail: Crumb[] = [{ href: "/", label: "ホーム" }, ...crumbs];

  return (
    <section className="relative isolate bg-ai-deep text-white overflow-hidden">
      {image && (
        <>
          <Image
            src={image.src}
            alt={image.alt}
            fill
            preload
            sizes="100vw"
            className={`object-cover -z-10 ${image.position ?? ""}`}
          />
          <div
            className="absolute inset-0 -z-10 bg-ai-deep/75 md:bg-transparent md:bg-[linear-gradient(90deg,rgba(17,27,48,0.95)_0%,rgba(17,27,48,0.82)_45%,rgba(17,27,48,0.35)_100%)]"
            aria-hidden="true"
          />
        </>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-14 md:pt-10 md:pb-20">
        <nav aria-label="パンくずリスト">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-white/60">
            {trail.map((c, i) => {
              const last = i === trail.length - 1;
              return (
                <li key={c.label} className="flex items-center gap-2">
                  {c.href && !last ? (
                    <Link href={c.href} className="link-draw hover:text-white">
                      {c.label}
                    </Link>
                  ) : (
                    <span aria-current={last ? "page" : undefined} className={last ? "text-white/85" : ""}>
                      {c.label}
                    </span>
                  )}
                  {!last && <span aria-hidden="true">/</span>}
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="enter max-w-3xl mt-10 md:mt-14">
          <span className="block w-10 h-[3px] bg-kohaku mb-6" aria-hidden="true" />
          <h1 className="text-[2rem] leading-[1.3] md:text-5xl md:leading-[1.2] font-black tracking-[-0.01em]">
            {title}
          </h1>
          {lead && (
            <p className="mt-6 text-base md:text-lg text-white/85 leading-loose max-w-2xl">{lead}</p>
          )}
          {children}
        </div>
      </div>
    </section>
  );
}
