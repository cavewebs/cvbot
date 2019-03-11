<?php
defined('BASEPATH') OR exit('No direct script access allowed');

$route['default_controller'] = 'index/home';
$route['home'] = 'index/home';
$route['coverage'] = 'index/coverage';
$route['logout'] = 'index/logout';
$route['contact'] = 'index/contact';
$route['register'] = 'index/register';
$route['signin'] = 'index/signin';
$route['forgot'] = 'index/forgot_password';
$route['reset'] = 'index/reset';
$route['documentation'] = 'index/docs';

$route['verify'] = 'dashboard/verify';
$route['dashboard'] = 'dashboard/profile';
$route['upgrade'] = 'dashboard/payment';
$route['payment_done'] = 'dashboard/payment_success';
$route['start_payment'] = 'dashboard/start_payment';


$route['404_override'] = '';
$route['translate_uri_dashes'] = FALSE;
