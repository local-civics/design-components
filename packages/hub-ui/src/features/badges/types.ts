import { IconName } from "../../components/Icon/icons";
import { BadgeActivityProps } from "./BadgeActivity/BadgeActivity";

type CriterionProps = {
  criterionId?: string;
  displayName?: string;
  namespace?: string;
  options?: BadgeActivityProps[];
};

/**
 * One badge, as the badges list and the home dashboard's badges card receive it.
 */
export type BadgeProps = {
  badgeId?: string;
  code?: string;
  displayName?: string;
  summary?: string;
  status?: string;
  level?: number;
  icon?: IconName;
  iconURL?: string;
  imageURL?: string;

  // Pathway + lesson-count + point-value metadata, shown on the badges list/grid.
  pathwayName?: string;
  numberOfLessons?: number;
  weight?: number;

  createdAt?: string;
  startedAt?: string;
  finishedAt?: string;
  progress?: number;
  target?: number;
  criteria?: CriterionProps[];
  choices?: BadgeActivityProps[];

  isLoading?: boolean;
  isLocked?: boolean;
  canSubmit?: boolean;
  editChoices?: boolean;
  readonly?: boolean;
  compact?: boolean;
  preview?: boolean;
  open?: boolean;

  onClick?: () => void;
  onOpen?: () => void;
  onClose?: () => void;
  onSubmit?: () => void;
};
