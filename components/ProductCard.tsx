import Badge from "@/components/Badge";
import GluckLogo from "@/components/GluckLogo";

type ProductCardProps = {
  name: string;
  category: string | null;
  imageUrl: string | null;
  minPrice: number | null;
  description: string | null;
};

export default function ProductCard({ name, category, imageUrl, minPrice, description }: ProductCardProps) {
  return (
    <div className="group flex items-center gap-[18px] rounded-2xl bg-white p-4 shadow transition-shadow duration-150 hover:shadow-lg">
      <div className="flex h-[120px] w-[120px] flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-mint/40">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={name}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <GluckLogo variant="icon" className="opacity-30" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        {category && <Badge className="mb-1">{category}</Badge>}
        <h2 className="text-lg font-semibold text-ink">{name}</h2>
        {description && <p className="truncate text-sm text-ink/70">{description}</p>}
      </div>
      {minPrice !== null && (
        <p className="whitespace-nowrap text-xl font-semibold text-ink">Desde ${minPrice}</p>
      )}
    </div>
  );
}
