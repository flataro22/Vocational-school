<?php
declare(strict_types=1);

function render_public_footer(): void
{
    ?>
    <footer class="public-footer">
        <div class="public-footer-inner">
            <a class="brand brand-light" href="home"><span class="brand-mark">V</span> Vocational Portal</a>
            <p>Programme information and public notices are loaded from the institution database.</p>
            <div class="public-footer-links"><a href="courses"><?= portal_icon('programs') ?> Programmes</a><a href="about"><?= portal_icon('about') ?> About</a><a href="login"><?= portal_icon('login') ?> Student sign in</a></div>
        </div>
        <div class="public-footer-bottom">© <?= e(date('Y')) ?> Vocational Portal</div>
    </footer>
    <?php
}

function render_portal_footer(): void
{
    ?>
    <footer class="site-footer">Vocational Portal <span>·</span> Registration, enrollment & student services</footer>
    <?php
}

function render_auth_footer(): void
{
    ?>
    <footer class="auth-footer">
        <a href="home">Home</a>
        <span aria-hidden="true">·</span>
        <a href="courses">Programmes</a>
        <span aria-hidden="true">·</span>
        <a href="about">About</a>
        <span class="auth-footer-copy">© <?= e(date('Y')) ?> Vocational Portal</span>
    </footer>
    <?php
}
