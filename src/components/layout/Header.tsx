'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import AppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Drawer from '@mui/material/Drawer';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';
import CoffeeOutlinedIcon from '@mui/icons-material/CoffeeOutlined';
import LocalCafeOutlinedIcon from '@mui/icons-material/LocalCafeOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import WorkOutlineRoundedIcon from '@mui/icons-material/WorkOutlineRounded';
import LoyaltyOutlinedIcon from '@mui/icons-material/LoyaltyOutlined';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
// Cropped to the roundel itself: the original PNG carries a wide transparent
// margin, which made the logo read smaller than the space it took.
import logo from '@/assets/logo-tight.png';
import { useLanguage } from '@/i18n/LanguageProvider';
import { localePath } from '@/i18n/config';
import { useCartContext } from '@/features/order/client/CartProvider';
import { useClubMember } from '@/features/club/client/useClubMember';
import { brand } from '@/theme/brand';
import { LangToggle } from './LangToggle';

const NAV = [
  // The menu, laid out like the printed one, labelled "Menú" — not "Carta",
  // which browser translators render as "Letter". Ordering for collection is
  // the button beside the bar, at /order.
  { href: '/menu', key: 'menu', Icon: LocalCafeOutlinedIcon },
  { href: '/shop', key: 'shop', Icon: StorefrontOutlinedIcon },
  { href: '/about', key: 'story', Icon: FavoriteBorderRoundedIcon },
  { href: '/#visit', key: 'findUs', Icon: PlaceOutlinedIcon },
  // On the bar on a computer too, not only in the phone menu — while the
  // Business Agent has a job on the website (`hasJobs`).
  { href: '/jobs', key: 'jobs', Icon: WorkOutlineRoundedIcon },
] as const;

/** The phone menu: every page plus the account, each with its icon. */
const DRAWER_NAV = [
  ...NAV,
  // In the phone menu and the footer; on a computer it's the club button.
  { href: '/club', key: 'club', Icon: LoyaltyOutlinedIcon },
  { href: '/account', key: 'account', Icon: PersonOutlineRoundedIcon },
] as const;

/**
 * `hasClub`: the café runs a coffee club, so "Join the club" sits in the bar,
 * beside the order button on a computer and beside the flags on a phone. For a
 * signed-in member it reads "My club" and opens their pass instead.
 *
 * `hasJobs`: Jobs is on the bar and in the phone menu only while the Business
 * Agent lists a job on the website (see jobsOnWebsite).
 */
export function Header({ hasClub = false, hasJobs = false }: { hasClub?: boolean; hasJobs?: boolean }) {
  const { t, lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const cart = useCartContext();
  const close = () => setOpen(false);
  // A member's button is "My club", to their pass at the top of the account page.
  const member = useClubMember(hasClub);
  const clubHref = localePath(lang, member ? '/account' : '/club');
  const nav = NAV.filter((item) => hasJobs || item.key !== 'jobs');
  const drawerNav = DRAWER_NAV.filter((item) => hasJobs || item.key !== 'jobs');

  return (
    <AppBar
      position="static"
      color="transparent"
      sx={{
        backgroundColor: 'rgba(247, 236, 228, 0.92)',
        backdropFilter: 'blur(10px)',
        boxShadow: 'none',
      }}
    >
      <Toolbar
        sx={{
          maxWidth: 1280,
          width: '100%',
          mx: 'auto',
          // Snug between 900 and 1200px, so the five links, the club and order
          // buttons, language and account fit on a small laptop in Spanish.
          gap: { xs: 0.5, md: 0.75, lg: 2 },
          // Kept slim: the roundel is the tallest thing on the bar, so the bar
          // is the roundel plus a little air. Pages that size themselves to the
          // screen subtract this (see HEADER_HEIGHT in theme/layout).
          minHeight: { xs: 60, md: 68 },
          py: 0,
        }}
      >
        <Box
          component={Link}
          href={localePath(lang, '/')}
          aria-label="Easy Beans Coffee"
          translate="no"
          sx={{
            display: 'flex',
            alignItems: 'center',
            textDecoration: 'none',
            color: 'inherit',
            // The roundel carries the wordmark, so it is drawn large enough to
            // read the type inside — the phone bar has room now the menu and
            // account live behind the button on the right.
            '& img': { height: { xs: 46, md: 52 }, width: 'auto' },
          }}
        >
          <Image src={logo} alt="" width={60} height={60} priority />
          <Box
            component="span"
            sx={{
              display: { xs: 'none', lg: 'inline' },
              ml: 1.75,
              fontFamily: 'var(--font-poppins)',
              fontWeight: 600,
              fontSize: '1.3rem',
              letterSpacing: '-0.025em',
              whiteSpace: 'nowrap',
            }}
          >
            Easy Beans Coffee
          </Box>
        </Box>

        <Box sx={{ flexGrow: 1 }} />

        <Box component="nav" sx={{ display: { xs: 'none', md: 'flex' }, gap: { md: 1.25, lg: 3 }, alignItems: 'center' }}>
          {nav.map((item) => {
            const href = localePath(lang, item.href);
            const active = pathname === href;
            return (
              <Box
                key={item.key}
                component={Link}
                href={href}
                aria-current={active ? 'page' : undefined}
                sx={{
                  position: 'relative',
                  py: 0.75,
                  textDecoration: 'none',
                  color: 'text.primary',
                  fontSize: { md: '0.875rem', lg: '0.9375rem' },
                  whiteSpace: 'nowrap',
                  fontWeight: 500,
                  '&:hover': { color: brand.rosePinkDeep },
                  '&::after': active
                    ? {
                        content: '""',
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        bottom: -4,
                        height: '1px',
                        backgroundColor: brand.rosePink,
                      }
                    : undefined,
                }}
              >
                {t.nav[item.key]}
              </Box>
            );
          })}
        </Box>

        {hasClub && (
          <Button
            component={Link}
            href={clubHref}
            variant="outlined"
            size="small"
            data-testid="header-club"
            aria-current={pathname === clubHref ? 'page' : undefined}
            sx={{
              flexShrink: 0,
              whiteSpace: 'nowrap',
              ml: { md: 1 },
              color: brand.rosePinkDeep,
              borderColor: brand.rosePink,
              '&:hover': { borderColor: brand.rosePinkDeep, backgroundColor: brand.rosePinkTint },
            }}
          >
            {member ? t.club.mine : t.club.join}
          </Button>
        )}

        <Button
          component={Link}
          href={localePath(lang, '/order')}
          variant="contained"
          size="small"
          sx={{ display: { xs: 'none', md: 'inline-flex' }, flexShrink: 0, whiteSpace: 'nowrap' }}
        >
          {t.nav.orderCta}
        </Button>

        {/* The flags, on phones too: switching language is one tap, not a
            trip into the menu. */}
        <Box sx={{ display: 'flex', flexShrink: 0 }}>
          <LangToggle />
        </Box>

        <IconButton
          aria-label={t.nav.account}
          size="small"
          component={Link}
          href={localePath(lang, '/account')}
          sx={{ display: { xs: 'none', md: 'inline-flex' } }}
        >
          <PersonOutlineRoundedIcon />
        </IconButton>

        {/* The jug is the order: it counts up as drinks go in, and opens the
            cart. On the bar on a computer; on a phone it is in the menu, and
            the menu button carries the count instead. */}
        <IconButton
          aria-label={t.order.cart}
          onClick={cart.openCart}
          sx={{ display: { xs: 'none', md: 'inline-flex' } }}
        >
          <Badge badgeContent={cart.count} color="primary">
            <CoffeeOutlinedIcon />
          </Badge>
        </IconButton>

        {/* Phones: the menu button sits top right, after the flags. A count on
            it says there is an order inside, now the jug lives in the menu. */}
        <IconButton
          edge="end"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          sx={{ display: { md: 'none' } }}
        >
          <Badge badgeContent={cart.count} color="primary" data-testid="menu-cart-count">
            <MenuIcon sx={{ fontSize: 30 }} />
          </Badge>
        </IconButton>
      </Toolbar>

      <Drawer
        anchor="right"
        open={open}
        onClose={close}
        slotProps={{ paper: { sx: { width: 'min(320px, 86vw)', backgroundColor: brand.cream } } }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', p: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Box component={Link} href={localePath(lang, '/')} onClick={close} aria-label="Easy Beans Coffee" sx={{ display: 'flex' }}>
              <Image src={logo} alt="" width={44} height={44} />
            </Box>
            <IconButton aria-label={t.popup.close} onClick={close}>
              <CloseIcon />
            </IconButton>
          </Box>

          <List component="nav" aria-label="Menu" sx={{ mx: -1 }}>
            {drawerNav.map(({ key, href, Icon }) => {
              const to = localePath(lang, href);
              const active = pathname === to;
              return (
                <ListItemButton
                  key={key}
                  component={Link}
                  href={to}
                  onClick={close}
                  aria-current={active ? 'page' : undefined}
                  data-testid={`drawer-${key}`}
                  sx={{
                    borderRadius: 3,
                    py: 1.25,
                    backgroundColor: active ? brand.white : 'transparent',
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 44, color: brand.rosePinkDeep }}>
                    <Icon />
                  </ListItemIcon>
                  <ListItemText
                    primary={t.nav[key]}
                    primaryTypographyProps={{ fontSize: '1.0625rem', fontWeight: 500 }}
                  />
                </ListItemButton>
              );
            })}
          </List>

          {/* The order, under the pages: the jug and its count, opening the
              cart. On a computer it is on the bar. */}
          <Box sx={{ mt: 1, pt: 1, mx: -1, borderTop: `1px solid ${brand.ink12}` }}>
            <ListItemButton
              onClick={() => {
                close();
                cart.openCart();
              }}
              data-testid="drawer-cart"
              sx={{ borderRadius: 3, py: 1.25 }}
            >
              <ListItemIcon sx={{ minWidth: 44, color: brand.rosePinkDeep }}>
                <Badge badgeContent={cart.count} color="primary">
                  <CoffeeOutlinedIcon />
                </Badge>
              </ListItemIcon>
              <ListItemText
                primary={t.order.cart}
                primaryTypographyProps={{ fontSize: '1.0625rem', fontWeight: 500 }}
              />
            </ListItemButton>
          </Box>

          <Box sx={{ flexGrow: 1 }} />

          <Button
            component={Link}
            href={localePath(lang, '/order')}
            onClick={close}
            variant="contained"
            size="large"
            fullWidth
            sx={{ mb: 'env(safe-area-inset-bottom, 0px)' }}
          >
            {t.nav.orderCta}
          </Button>
        </Box>
      </Drawer>
    </AppBar>
  );
}
