import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LockKeyhole } from 'lucide-react';
import { GlassInput } from '@/components/glass/GlassInput';
import { PillButton } from '@/components/glass/PillButton';
import { InsetInputGroup } from '@/components/glass/InsetInputGroup';
import type { OnboardingData } from '../components/OnboardingFlow';

const getToday = () => {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
};

const schema = z.object({
  preferred_name: z.string().trim()
    .min(1, 'Please enter your name')
    .max(50, 'Please use 50 characters or fewer'),
  date_of_birth: z.string().optional().refine(
    value => !value || value <= getToday(),
    'Date of birth cannot be in the future',
  ),
  pronouns: z.string().optional(),
  country: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

interface Props {
  onNext: (data: Partial<OnboardingData>) => void;
  initialData: Partial<OnboardingData>;
}

const pronounOptions = ['she/her', 'they/them', 'he/him', 'she/they', 'any', 'prefer not to say'];
const countries = [
  'Australia', 'Brazil', 'Canada', 'China', 'France', 'Germany', 'India',
  'Indonesia', 'Ireland', 'Italy', 'Japan', 'Mexico', 'New Zealand',
  'Nigeria', 'Pakistan', 'Philippines', 'Singapore', 'South Africa',
  'United Arab Emirates', 'United Kingdom', 'United States',
];

export function PersonalInfoStep({ onNext, initialData }: Props) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
    setValue,
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      preferred_name: initialData.preferred_name || '',
      date_of_birth: initialData.date_of_birth || '',
      pronouns: initialData.pronouns || '',
      country: initialData.country || '',
    },
  });

  const selectedPronouns = watch('pronouns');

  const onSubmit = async (formData: FormData) => {
    onNext({ ...formData });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6 sm:gap-7">
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-vivid-peony">
          A little about you
        </p>
        <h2 className="font-heading text-2xl font-bold leading-tight text-dark-peony sm:text-3xl">
          Let's get to know you
        </h2>
        <p className="max-w-prose font-body text-sm leading-relaxed text-rose-berry">
          Make this space yours. Only your name is required; you can update the rest any time.
        </p>
      </div>

      <div className="flex flex-col gap-5">
        <InsetInputGroup>
        <GlassInput
          id="preferred-name"
          label="What should we call you?"
          placeholder="Your preferred name"
          error={errors.preferred_name?.message}
          hint="This is how we'll greet you in HERLIFE."
          autoComplete="given-name"
          maxLength={50}
          required
          aria-required="true"
          {...register('preferred_name')}
        />

        <GlassInput
          id="date-of-birth"
          label="Date of birth (optional)"
          type="date"
          max={getToday()}
          error={errors.date_of_birth?.message}
          hint="Helps us tailor age-relevant guidance."
          {...register('date_of_birth')}
        />
        </InsetInputGroup>

        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="text-sm font-semibold text-dark-peony font-body">
            Pronouns <span className="font-normal text-rose-berry">(optional)</span>
          </legend>
          <div className="flex flex-wrap gap-2" aria-label="Choose your pronouns">
            {pronounOptions.map(p => (
              <button
                key={p}
                type="button"
                onClick={() => setValue('pronouns', selectedPronouns === p ? '' : p)}
                aria-pressed={selectedPronouns === p}
                className={`min-h-11 rounded-full border px-4 py-2.5 text-sm font-body font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vivid-peony focus-visible:ring-offset-2 active:scale-[0.98] ${
                  selectedPronouns === p
                    ? 'gradient-peony border-transparent text-white shadow-soft'
                    : 'border-petal-blush bg-white/70 text-dark-peony hover:border-vivid-peony/60 hover:bg-petal-blush/40'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </fieldset>

        <GlassInput
          id="country"
          label="Country (optional)"
          placeholder="Start typing your country"
          autoComplete="country-name"
          list="onboarding-country-suggestions"
          {...register('country')}
        />
        <datalist id="onboarding-country-suggestions">
          {countries.map(country => <option key={country} value={country} />)}
        </datalist>
      </div>

      <aside className="flex items-start gap-3 rounded-2xl border border-petal-blush/80 bg-petal-white/75 p-4 sm:p-5">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-deep-rose shadow-sm">
          <LockKeyhole size={17} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-dark-peony">Your details stay private</h3>
          <p className="mt-1 text-xs leading-relaxed text-rose-berry sm:text-sm">
            Your personal information is stored securely and never shared with third parties.
          </p>
        </div>
      </aside>

      <PillButton
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        isLoading={isSubmitting}
        className="min-h-14 rounded-2xl shadow-soft transition-shadow hover:shadow-glass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vivid-peony focus-visible:ring-offset-2"
      >
        {isSubmitting ? 'Saving your details…' : 'Continue'}
        {!isSubmitting && <span aria-hidden="true">→</span>}
      </PillButton>
    </form>
  );
}
