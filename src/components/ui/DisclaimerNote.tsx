import { ShieldAlert } from 'lucide-react';

interface DisclaimerNoteProps {
  text?: string;
}

export function DisclaimerNote({
  text = 'Experimental synthetic-data models. Predictions are decision-support estimates only and must never automatically determine student placement, exclusion, or punishment. Mandatory human review required.',
}: DisclaimerNoteProps) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/[0.07] dark:bg-[#D4AF37]/[0.08] px-4 py-3 text-xs leading-relaxed text-[#5B4506] dark:text-[#F3DF9B]">
      <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#9A7A16] dark:text-[#D4AF37]" />
      <p>{text}</p>
    </div>
  );
}
