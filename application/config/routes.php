<?php
defined('BASEPATH') OR exit('No direct script access allowed');

$route['default_controller'] = 'index/home';
$route['home'] = 'index/home';
$route['cv_old_new'] = 'index/cv_old_new_post';
$route['logout'] = 'index/logout';
$route['contact'] = 'index/contact';
$route['about'] = 'index/about';
$route['pricing'] = 'index/pricing';
$route['signin'] = 'index/signin';
$route['forgot'] = 'index/forgot_password';
$route['get_name'] = 'index/name_get';
$route['verify_code'] = 'index/verify_get';
$route['register'] = 'index/register';
$route['create_password'] = 'index/password_get';
$route['reset'] = 'index/reset';
$route['documentation'] = 'index/docs';
$route['login_now'] = 'index/login_get';
$route['logout'] = 'index/logout';
$route['user_cv_preview'] = 'index/user_cv_preview_get';
$route['create_new_cv'] = 'index/create_new_cv_post';
$route['test'] = 'index/check_last_id';
$route['test1'] = 'index/check_redirect';
$route['new_cv_parser/(:any)/(:any)/(:any)'] = 'index/new_cv_parser_post';
$route['new_cv_parser/(:any)/(:any)'] = 'index/new_cv_parser_post';
$route['preview_cv'] = 'index/list_cv_to_preview';
$route['chose_design/(:any)'] = 'index/cv_designs_get';
$route['preview_cv/(:any)'] = 'index/preview_cv_post';
$route['download/(:any)'] = 'index/download_cv_post';
$route['download_now/(:any)'] = 'index/download_now';
$route['verify'] = 'dashboard/verify';
$route['dashboard'] = 'dashboard/profile';
$route['upgrade'] = 'dashboard/payment';
$route['donate'] = 'index/donation';
$route['payment_done'] = 'dashboard/payment_success';
$route['start_payment'] = 'dashboard/start_payment';
$route['start_donation'] = 'index/start_donation';
$route['set_new_password'] = 'index/set_new_password';
$route['submit_contact'] = 'index/submit_contact';


$route['404_override'] = '';
$route['translate_uri_dashes'] = FALSE;
