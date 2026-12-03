import Link from 'next/link';
import { TextAnimate } from '../ui/text-animate'
import EchoIcon from './echo-icon'
import { cn } from '@/lib/utils';
interface LogoProps {
    myClassName?: string;
    animationDuration?: number;
}
const Logo = ({ myClassName, animationDuration }: LogoProps) => {
    const textVariants = animationDuration === undefined
        ? undefined
        : {
            hidden: { x: 20, opacity: 0 },
            show: {
                x: 0,
                opacity: 1,
                transition: { duration: animationDuration },
            },
            exit: {
                x: -20,
                opacity: 0,
                transition: { duration: animationDuration },
            },
        };

    return (
        <>
            <Link href="/" className="logoContainer flex items-center gap-2 text-foreground font-medium px-3">
                <EchoIcon className={cn("bg-accent-foreground text-accent h-7 w-7 min-w-7 p-1 rounded-sm ",myClassName)} />
                <TextAnimate
                    animation="slideLeft"
                    by="character"
                    duration={animationDuration}
                    variants={textVariants}
                    className={cn('hidden md:flex', myClassName)}
                >
                    Echo
                </TextAnimate>
            </Link>
        </>
    )
}

export default Logo