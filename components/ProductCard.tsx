import Badge from "@/components/Badge";
import GluckLogo from "@/components/GluckLogo";

type ProductCardProps = {
  name: string;
  category: string | null;
  imageUrl: string | null;
  minPrice: number | null;
};

export default function ProductCard({ name, category, imageUrl, minPrice }: ProductCardProps) {
  return (
    <div className="group rounded-2xl bg-white p-4 shadow transition-shadow duration-150 hover:shadow-lg">
      <div className="mb-3 flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-mint/40">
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
      {category && (
        <Badge className="mb-2" tone="default">
          {category}
        </Badge>
      )}
      <h2 className="font-semibold text-ink">{name}</h2>
      {minPrice !== null && <p className="mt-1 text-sm text-ink/70">Desde ${minPrice}</p>}
    </div>
  );
}
