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
    $this->site_name = 'Easy Football API';
	  $this->user = $this->session->email;
    $this->load->library('user_agent');
   //include it
    //include "captcha.php";
    //$_SESSION['captcha'] = simple_php_captcha();
  }

  public function is_restricted() {
    if ($this->session->loggedin) {
      return true;
    } else {
            $this->session->set_userdata('page_url',  current_url());
      redirect(site_url('home'));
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
