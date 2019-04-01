<?php
defined('BASEPATH') or die('Direct access is not allowed');

class My_Controller extends CI_Controller {
  public function __construct() {
    parent::__construct();
    $this->load->helper('form');
    $this->load->library('form_validation');
    $this->load->library('session');
    $this->load->helper('url');
    //$this->load->helper('captcha');
    $this->load->database();
    $this->site_name = 'QuickCV App';
	  $this->user = $this->session->demail;
    $this->load->library('user_agent');
   //include it
    //include "captcha.php";
    //$_SESSION['captcha'] = simple_php_captcha();
  }

  public function is_restricted() {
    if ($this->session->loggedin) {
      return true;
    } else {
      $data = array(
          "feedback"=>[
            "a"=>"Sorry the page you tried to visit requires you to login",
            "b"=>"What is your Email, let me check if you are registered",
            ],
          "nextUrl"=>"create_new_cv");   
            $_SESSION['home_message'] = $data;  
           $this->session->mark_as_temp('home_message', 40); 
            redirect(site_url());
    }
  }

  public function is_authed() {
    if ($this->session->loggedin) {
       redirect(site_url('dashboard'));
    } else {
     return true;
    }
  }

  public function admin_restricted(){
  if ($this->session->admin_logged) {
    return true;
  } else {
    redirect(site_url('admin/index'));
  }
}


  public function header($title) {
    $data['site_name'] = $this->site_name;
        $data['langi'] = $this->agent->languages();

    $data['title'] = $title;
    return $this->load->view('header', $data);
  }

  public function footer($data = NULL) {
    $data['site_name'] = $this->site_name;
    return $this->load->view('footer', $data);
  }

  public function admin_header($title) {
    $data['site_name'] = $this->site_name;
    $data['title'] = $title;
    // $data['sup_msg'] = $this->db->get_where('support_replies', array('reciever_email' =>$this->user, 'read_status' => '0'))->num_rows();

    return $this->load->view('admin_header', $data);
  }

  public function admin_footer($data = NULL) {
      $data['site_name'] = $this->site_name;
      return $this->load->view('admin_footer', $data);
    }
} 

?>
