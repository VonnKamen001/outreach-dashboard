import { Sparkles } from "lucide-react";

export default function Placeholder({ title, note }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="display text-[28px] leading-tight sm:text-[32px]">{title}</h1>
      <div className="tile grid min-h-[45vh] place-items-center rounded-[20px] p-8 text-center">
        <div className="max-w-sm">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-accent text-white"><Sparkles size={17} /></span>
          <p className="mt-4 text-[13px]">{note}</p>
          <p className="faint mt-2 text-[11px]">Coming in step 2</p>
        </div>
      </div>
    </div>
  );
}
